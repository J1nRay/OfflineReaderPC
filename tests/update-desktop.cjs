const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../release/rehearsal');
if(!process.versions.electron){
  const dir=fs.mkdtempSync(path.resolve(__dirname,'../release/upgrade-'));
  for(const step of ['seed','update','disabled']){
    const runtime=process.argv.includes('--ia32') ? path.resolve('release/runtime-ia32/electron.exe') : require('electron');
    const result=spawnSync(runtime,[__filename,step,dir],{windowsHide:true,timeout:50000,stdio:'inherit'});
    console.log(step,result.status,dir);
    if(result.status!==0)process.exit(1);
  }
  process.exit(0);
}
const {app,net}=require('electron');
const [, ,step,dir]=process.argv;
const log=msg=>fs.appendFileSync(path.join(dir,'result.txt'),msg+'\n');
app.setPath('userData',dir);
const seed=step==='seed';
let requests=[];
if(!seed){
  Object.defineProperty(app,'isPackaged',{value:true});
  app.getVersion=()=> '1.8.9';
  Object.defineProperty(net,'fetch',{value:async url=>{
    const name=url.split('/').pop();
    requests.push(name);
    log(name);
    return new Response(fs.readFileSync(path.join(root,name.endsWith('.exe')?process.arch:'',name)));
  }});
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.on('browser-window-created',(_,win)=>{
  const c=win.webContents;
  win.show=()=>{};
  c.setBackgroundThrottling(false);
  const run=script=>c.executeJavaScript(script);
  const click=async selector=>{
    await run('document.querySelector('+JSON.stringify(selector)+').click()');
    await sleep(650);
  };
  const label=async text=>{
    await run('[...document.querySelectorAll("button")].find(b=>b.innerText.trim()==='+JSON.stringify(text)+').click()');
    await sleep(650);
  };
  c.once('did-finish-load',async()=>{
    try {
      await sleep(1300);
      if(seed){
        await run(`(()=>{const dataTransfer=new DataTransfer();dataTransfer.items.add(new File(['第一章 山水\\n'+'沿河读书。\\n'.repeat(500)],'测试小说.txt'));document.querySelector('.bookshelf-view').dispatchEvent(new DragEvent('drop',{dataTransfer,cancelable:true}))})()`);
        await sleep(1300);
        await click('.rc-dialog-footer .rc-btn-primary');
        await click('.book-action.start');
        await run("document.querySelector('#main').scrollTop=1200;localStorage.setItem('minutes:2026-12-01','111')");
        await sleep(1000);
        await label('书架');
      }
      assert.equal(await run("document.querySelectorAll('.book-card').length"),1);
      assert.equal(await run("localStorage.getItem('minutes:2026-12-01')"),'111');
      assert.ok(await run("Object.keys(localStorage).some(k=>k.startsWith('reader-position:'))"));
      if(step==='update'){
        assert.equal(requests.length,2);
        await label('知道了');
        await label('下载更新');
        for(let n=0;n<80 && !await run("document.body.innerText.includes('下载完成')");n++)await sleep(150);
        assert.ok(await run("document.body.innerText.includes('下载完成')"));
        assert.equal(requests.length,3);
        await label('稍后');
        await label('设置');
        await click('.updates input');
        await run("localStorage.setItem('update-last','2025-01-01')");
      }
      if(step==='disabled'){
        assert.equal(requests.length,0);
        await label('设置');
        await label('立即检查');
        assert.equal(requests.length,2);
        assert.equal(await run("localStorage.getItem('update-auto')"),'off');
      }
      c.session.flushStorageData();
      log('OK '+step);
      app.quit();
    }catch(e){
      log(e.stack);log(await run('document.body.innerText.slice(-550)'));
      app.exit(1);
    }
  });
});
const unpacked=seed ? path.resolve(__dirname,'../release/win-unpacked') :
  path.join(root,process.arch,process.arch==='ia32'?'win-ia32-unpacked':'win-unpacked');
require(path.join(unpacked,'resources/app.asar/dist-electron/main.js'));
