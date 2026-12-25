import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync, sign, createHash} from 'node:crypto';
import {readFileSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import * as manifest from '../electron/manifest.mjs';
import {publish} from '../scripts/publish.mjs';
import ts from 'typescript';
import {createRequire} from 'node:module';
import {EventEmitter} from 'node:events';
const require=createRequire(import.meta.url);
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const body=Buffer.from('test');
const data={version:'2.0.1',product:'com.offlinereader.pc',notes:'<b>test</b>',files:['ia32','x64'].map(arch=>({
  arch,name:manifest.nameFor('2.0.1',arch),size:body.length,sha512:manifest.hash(body)
}))};
const raw=Buffer.from(JSON.stringify(data)),sig=sign(null,raw,privateKey);
function read(input){
  const bytes=Buffer.from(JSON.stringify(input));
  return manifest.readManifest(bytes,sign(null,bytes,privateKey),publicKey);
}
test('签名、文件名、架构、版本、摘要',()=>{
  assert.deepEqual(read(data),{version:data.version,notes:data.notes,files:data.files});
  assert.throws(()=>manifest.readManifest(raw,sig,generateKeyPairSync('ed25519').publicKey));
  assert.throws(()=>manifest.readManifest(Buffer.concat([raw,Buffer.from(' ')]),sig,publicKey));
  for(const version of ['2.0.1-beta','../1','01.2.3',null]) assert.throws(()=>read({...data,version}));
  const [x,y]=data.files;
  for(const files of [[x],[x,x],[{...x,name:'../test'},y]])assert.throws(()=>read({...data,files}));
  assert.equal(manifest.selectUpdate(data,'1.9.0','ia32'),x);
  for(const version of ['2.0.1','2.0.10']) assert.equal(manifest.selectUpdate(data,version,'x64'),undefined);
  assert.throws(()=>manifest.assertFile(x,4,manifest.hash('fail')));
});

test('草稿中断重试、发布响应丢失、冲突保护',()=>{
  const files=['package.json','package-lock.json'].map(path=>({path,name:path}));
  let record, count=0;
  const api={
    find:()=>record,
    create:(tag_name,target_commitish)=>record={tag_name,target_commitish,draft:true,assets:[]},
    upload:(_,name)=>{
      if(++count===2)throw Error('断网');
      record.assets.push({name,state:'uploaded',digest:'sha256:'+createHash('sha256').update(readFileSync(name)).digest('hex')});
    },
    read:()=>record,
    publish:()=>{record.draft=false;throw Error('响应丢失');}
  };
  const run=()=>publish(api,'v2.0.1','abc',files,'notes');
  assert.throws(run,/断网/);
  assert.equal(record.draft,true);
  assert.throws(run,/响应丢失/);
  run();
  assert.equal(count,3);
  record.assets[0].digest='bad';
  assert.throws(run,/冲突/);
});

for(const restart of [true,false]) test('主进程下载、取消、复验、保存与'+(restart?'重启':'退出')+'安装',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'reader-update-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  let invoke, calls=0, saved=false, launched, offline=true, slow=false, quit=false;
  const win=new EventEmitter();
  const wc=win.webContents={mainFrame:{},isDestroyed:()=>false,session:{flushStorageData(){}},
    send:channel=>{if(channel==='updates:save') void run(saved?'saved':'failed');}};
  const run=action=>invoke({sender:wc,senderFrame:wc.mainFrame},action);
  const modules={
    './manifest.mjs':manifest,
    electron:{app:{getVersion:()=> '1.9.0',isPackaged:true,getPath:()=>dir,quit:()=>quit=true},
      ipcMain:{handle:(_,fn)=>invoke=fn},net:{fetch:async(url,{signal})=>{
        if(offline)throw Error();
        if(url.endsWith('json'))return new Response(raw);
        if(url.endsWith('sig'))return new Response(sig);
        calls++;
        if(slow)return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error())));
        return new Response(body);
      }}},
    'node:child_process':{spawn:(path,args)=>{
      launched={path,args};
      const child=new EventEmitter(); child.unref=()=>{};
      queueMicrotask(()=>child.emit('spawn'));
      return child;
    }}
  };
  const source=ts.transpile(readFileSync('electron/updates.ts','utf8'),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true});
  const exports={};
  new Function('require','exports','READER_PUBLIC_KEY',source)(id=>modules[id]||require(id),exports,publicKey);
  exports.registerUpdates(win);
  await assert.rejects(invoke({sender:wc,senderFrame:{}},'download'));
  assert.equal((await run('auto')).phase,'error');
  offline=false;
  assert.equal((await run('check')).phase,'available');
  assert.equal(calls,0);
  slow=true;
  const downloading=run('download');
  for(let n=0; n<200 && !calls; n++) await new Promise(r=>setTimeout(r,5));
  assert.equal(calls,1);
  await run('cancel');
  assert.equal((await downloading).phase,'available');
  slow=false;
  assert.equal((await run('download')).phase,'ready');
  assert.equal((await run('install')).phase,'ready');
  assert.equal(launched,undefined);
  const folder=join(dir,'update-cache');
  const exe=require('fs').readdirSync(folder)[0];
  writeFileSync(join(folder,exe),'fail');
  assert.equal((await run('install')).phase,'available');
  assert.equal(launched,undefined);
  saved=true;
  await run('download');
  await run('exit');
  await run('later');
  assert.equal((await run('state')).exit,false);
  if(restart){
    await run('install');
    assert.equal(quit,true);
    assert.deepEqual(launched.args,['/S','--updated','--force-run']);
    return;
  }
  await run('exit');
  let prevented=false;
  win.emit('close',{preventDefault:()=>prevented=true});
  for(let i=0;i<100&&!quit;i++)await new Promise(r=>setTimeout(r,5));
  assert.ok(prevented && quit);
  assert.deepEqual(launched.args,['/S','--updated']);
});
