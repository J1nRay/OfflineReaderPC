import { app, BrowserWindow, ipcMain, net } from 'electron';
import path from 'node:path';
import { createReadStream, promises as fs } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { base, readManifest, selectUpdate, assertFile, type Asset } from './manifest.mjs';

declare const READER_PUBLIC_KEY: string;

async function receive(url:string, limit:number, signal:AbortSignal, write:(part:Uint8Array)=>Promise<void>) {
  const response = await net.fetch(url,{signal,credentials:'omit',cache:'no-store'});
  if (!response.ok || !response.body) throw Error('无法连接更新源');
  const reader = response.body.getReader();
  let size = 0;
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) return;
      size += value.length;
      if (size > limit) throw Error('文件过大');
      await write(value);
    }
  } finally { await reader.cancel().catch(()=>{}); }
}

async function metadata(name:string, limit:number, signal:AbortSignal) {
  const chunks:Uint8Array[]=[];
  await receive(base+'/latest/download/'+name,limit,signal,async part=>{ chunks.push(part); });
  return Buffer.concat(chunks);
}

export function registerUpdates(win:BrowserWindow) {
  const wc=win.webContents;
  const current=app.getVersion();
  const enabled=app.isPackaged && !!READER_PUBLIC_KEY;
  const state={enabled, phase:'idle', version:'', notes:'', size:0, received:0, exit:false, error:'', manual:false};
  let approved=false, task:AbortController|undefined;
  let offer:{raw:Buffer; signature:Buffer; file:Asset}|undefined;
  let installer='';
  const send=()=>{ if (!wc.isDestroyed()) wc.send('updates:state',state); };
  const change=(phase:string,error='')=>{ Object.assign(state,{phase,error}); send(); };
  const dir=path.join(app.getPath('userData'),'update-cache');
  const cleanup=!enabled ? Promise.resolve() : fs.mkdir(dir,{recursive:true}).then(async()=>{
    for (const name of await fs.readdir(dir)) {
      if (/^[a-f0-9-]{36}\.exe$/.test(name)) await fs.unlink(path.join(dir,name)).catch(()=>{});
    }
  }).catch(()=>{});

  async function check(manual:boolean) {
    state.manual=manual;
    change('checking');
    const signal=AbortSignal.timeout(20000);
    const [raw,signature]=await Promise.all([metadata('update.json',65536,signal),metadata('update.sig',64,signal)]);
    const data=readManifest(raw,signature,READER_PUBLIC_KEY);
    const file=selectUpdate(data,current,process.arch);
    if (!file) return change('latest');
    offer={raw,signature,file};
    Object.assign(state,{version:data.version,notes:data.notes,size:file.size});
    change('available');
  }

  async function download(file:Asset) {
    const controller=task=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15*60*1000);
    state.received=0;
    change('downloading');
    try {
      await cleanup;
      installer=path.join(dir,randomUUID()+'.exe');
      const handle=await fs.open(installer,'wx');
      const digest=createHash('sha512');
      let last=0;
      try {
        await receive(base+'/download/v'+state.version+'/'+file.name,file.size,controller.signal,async part=>{
          await handle.writeFile(part);
          digest.update(part);
          state.received+=part.length;
          if (Date.now()-last>150) { send(); last=Date.now(); }
        });
        controller.signal.throwIfAborted();
        assertFile(file,state.received,digest.digest('hex'));
      } finally { await handle.close(); }
      controller.signal.throwIfAborted();
      change('ready');
    } catch {
      if (installer) await fs.unlink(installer).catch(()=>{});
      change('available',controller.signal.aborted ? '下载已停止，可重新下载' : '下载或校验失败，请检查网络和磁盘空间后重试');
    } finally { clearTimeout(timer); task=undefined; }
  }

  let finish:((ok:boolean)=>void)|undefined;
  async function install(restart:boolean) {
    if (!offer || state.phase!=='ready') return;
    state.exit=false;
    change('installing');
    try {
      const data=readManifest(offer.raw,offer.signature,READER_PUBLIC_KEY);
      const file=selectUpdate(data,current,process.arch)!;
      const hash=createHash('sha512');
      let size=0;
      for await (const chunk of createReadStream(installer)) { hash.update(chunk); size+=chunk.length; }
      assertFile(file,size,hash.digest('hex'));
    } catch { return change('available','安装包失效，请重新下载'); }
    const saved=await new Promise<boolean>(resolve=>{
      const timer=setTimeout(()=>resolve(false),15000);
      finish=ok=>{ clearTimeout(timer); resolve(ok); };
      if (!wc.isDestroyed()) wc.send('updates:save');
    });
    finish=undefined;
    if (!saved) return change('ready','请先完成书库操作并确认阅读进度已保存，然后重试');
    try {
      wc.session.flushStorageData();
      const child=spawn(installer,['/S','--updated',...(restart?['--force-run']:[])],{detached:true,stdio:'ignore'});
      await new Promise<void>((resolve,reject)=>{ child.once('error',reject); child.once('spawn',resolve); });
      child.unref();
      approved=true;
      app.quit();
    } catch { change('ready','安装程序启动失败，请重试或手动覆盖安装'); }
  }

  win.on('close',e=>{
    if (approved) return;
    if (state.phase==='installing' || state.exit) { e.preventDefault(); void install(false); }
    else task?.abort();
  });
  ipcMain.handle('updates',async(e,action:string)=>{
    if (e.sender!==wc || e.senderFrame!==wc.mainFrame) throw Error('无效请求');
    if (!enabled || action==='state') return state;
    if (action==='saved' || action==='failed') finish?.(action==='saved');
    else if (action==='cancel') task?.abort();
    else if (['idle','latest','error'].includes(state.phase) && ['check','auto'].includes(action)) {
      try { await check(action==='check'); } catch { change('error','更新检查失败，请检查网络或稍后重试'); }
    } else if (state.phase==='available' && action==='download' && offer) await download(offer.file);
    else if (state.phase==='ready' && action==='install') await install(true);
    else if (state.phase==='ready' && ['exit','later'].includes(action)) {
      state.exit=action==='exit'; send();
    } else if (state.phase==='available' && action==='skip') { offer=undefined; change('idle'); }
    return state;
  });
  win.once('closed',()=>ipcMain.removeHandler('updates'));
}
