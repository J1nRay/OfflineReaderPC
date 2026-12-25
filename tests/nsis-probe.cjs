/* Test-only entry for the installed QA app. root is supplied by nsis-build. */
const {app,net}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const arch=process.arch, v=app.getVersion(), seed=v==='1.9.0';
const log=s=>fs.appendFileSync(path.join(root,arch+'.log'),v+' '+s+'\n');
const profile=path.join(root,'profile-'+arch);
fs.mkdirSync(profile,{recursive:true});
app.setPath('userData',profile);
log('start '+process.execPath);
Object.defineProperty(net,'fetch',{value:async url=>{
  const name=url.split('/').pop();
  log(name);
  if(['update.json','update.sig'].includes(name))return new Response(fs.readFileSync(path.join(root,name)));
  assert.equal(name,'OfflineReader-2.0.1-'+arch+'.exe');
  return new Response(fs.readFileSync(path.join(root,'artifacts',arch,'2.0.1',name)));
}});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>{log('TIMEOUT');app.exit(1)},60000);
app.on('browser-window-created',(_,win)=>{
  win.show=()=>{};
  const c=win.webContents;
  c.setBackgroundThrottling(false);
  const run=s=>c.executeJavaScript(s);
  const click=async selector=>{await run('document.querySelector('+JSON.stringify(selector)+').click()');await wait(700)};
  const button=async text=>{await run('[...document.querySelectorAll("button")].find(b=>b.innerText.trim()==='+JSON.stringify(text)+').click()');await wait(600)};
  c.once('did-finish-load',async()=>{
    try{
      await wait(1400);
      if(seed){
        await run(`(()=>{const dataTransfer=new DataTransfer();dataTransfer.items.add(new File(['第一章 山水\\n'+'沿河读书。\\n'.repeat(500)],'测试小说.txt'));document.querySelector('.bookshelf-view').dispatchEvent(new DragEvent('drop',{dataTransfer,cancelable:true}))})()`);
        await wait(1200);
        await click('.rc-dialog-footer .rc-btn-primary');
        await click('.book-action.start');
        await run("document.querySelector('#main').scrollTop=1200;localStorage.setItem('minutes:2026-12-01','111')");
        await wait(900);
        await button('书架');
      }
      assert.equal(await run("document.querySelectorAll('.book-card').length"),1);
      assert.equal(await run("localStorage.getItem('minutes:2026-12-01')"),'111');
      assert.ok(await run("Object.keys(localStorage).some(k=>k.startsWith('reader-position:'))"));
      log('data OK');
      if(v==='2.0.0'){
        await button('知道了');
        await button('下载更新');
        for(let i=0;i<100&&!await run("document.body.innerText.includes('下载完成')");i++)await wait(150);
        log('install requested');
        if(arch==='x64')await button('立即重启更新');
        else {await button('退出时安装'); win.close()}
        return;
      }
      if(v==='2.0.1'){
        await click('.book-action.start');
        assert.ok(await run("document.querySelector('#text-content').innerText.includes('沿河读书') && document.querySelector('#main').scrollTop>0"));
      }
      c.session.flushStorageData();
      log('PASS');
      app.quit();
    }catch(e){log(e.stack);log(await run("document.body.innerText.slice(-450)"));app.exit(1)}
  });
});
require('./dist-electron/main.js');
