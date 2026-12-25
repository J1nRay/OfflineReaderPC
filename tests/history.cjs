// 在独立的 Electron 用户目录中验证打包产物。运行前先 npm run build:win。
const {app} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const dir = fs.mkdtempSync(path.resolve(__dirname,'../release/stats-'));
const log = msg => fs.appendFileSync(path.join(dir,'checks.txt'), String(msg)+'\n');
app.setPath('userData',dir);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
setTimeout(()=>{log('timeout');app.exit(2)},160000);
app.on('browser-window-created',(_,win)=>{
  const c=win.webContents;
  c.setBackgroundThrottling(false);
  const run=script=>c.executeJavaScript(script);
  const click=async selector=>{
    await run('[...document.querySelectorAll('+JSON.stringify(selector)+')].at(-1).click()');
    await sleep(360);
  };
  const label=async text=>{
    await run(`[...document.querySelectorAll('button')].find(el=>el.innerText.trim()===${JSON.stringify(text)}).click()`);
    await sleep(360);
  };
  const snap=async name=>fs.writeFileSync(path.join(dir,name+'.png'),(await c.capturePage()).toPNG());
  const check=async (expression,name)=>{
    assert.ok(await run(expression),name);
    log('OK '+name);
  };
  const drop=async text=>{
    await run(`(()=>{const dataTransfer=new DataTransfer();dataTransfer.items.add(new File([${JSON.stringify(text)}],'南山手记.txt'));document.querySelector('.bookshelf-view').dispatchEvent(new DragEvent('drop',{dataTransfer,cancelable:true}))})()`);
    await sleep(950);
  };
  c.on('console-message',(_,level,msg)=>{if(level>=2)log(msg.slice(0,300))});
  c.once('did-finish-load',async()=>{
    try {
      await sleep(900);
      await drop('第一章 风声\n山谷传来了清晨的风。');
      await click('.rc-dialog-footer .rc-btn-primary');
      await click('.book-action.start');
      await run("const url=new URLSearchParams(location.hash.split('?')[1]).get('detailUrl');const day=new Date().toLocaleDateString('sv-SE');const k='minutes:'+day+':'+url;localStorage.setItem('minutes:'+day,'120');localStorage.setItem(k,'1500');localStorage.setItem('minutes:'+day+':deleted','300');void 0");
      await label('最近阅读');
      await check("document.querySelector('.summary').innerText.includes('32 分钟')",'legacy and book totals');
      await check("document.querySelector('.ranking button').innerText.includes('南山手记')",'daily ranking');
      await run(`for(let i=1;i<=22;i++) {
        if (i%4===0) continue;
        const d=new Date();d.setDate(d.getDate()-i);
        localStorage.setItem('minutes:'+d.toLocaleDateString('sv-SE')+':'+url,String(60*(8+i*7%49)));
      }`);
      const reload = async () => {
        const ready=new Promise(resolve=>c.once('did-finish-load',resolve));
        c.reload();
        await ready;
        await sleep(1100);
      };
      await reload();
      await check("document.querySelectorAll('.week .active').length===6",'week filters date range');
      await snap('week');
      await label('年');
      await check("document.querySelectorAll('.year button').length===12",'year');
      await click('.year .active');
      await snap('month');
      await check("document.querySelectorAll('.grid button').length>=28",'month');
      await click('.grid .active');
      await check("document.querySelector('.pick input').value===new Date().toLocaleDateString('sv-SE')",'day');
      await snap('day');
      await click('.stats .switch');
      await check("localStorage.getItem('reading-stats-disabled')==='1'",'off');
      await reload();
      await check("document.querySelector('.switch').getAttribute('aria-checked')==='false'",'persists after reload');
      await run("const k=Object.keys(localStorage).find(key=>key.startsWith('minutes:'+new Date().toLocaleDateString('sv-SE')+':')&&!key.endsWith(':deleted'))");
      const before=await run("localStorage.getItem(k)");
      await click('.ranking button:enabled');
      await sleep(5300);
      await label('最近阅读');
      assert.equal(await run("localStorage.getItem(k)"),before);
      log('OK paused timer');
      await click('.stats .switch');
      await click('.ranking button:enabled');
      await run("window.dispatchEvent(new Event('focus'))");
      await sleep(5500);
      await label('最近阅读');
      await check("Number(localStorage.getItem(k))>Number("+before+")",'live timer');
      await label('清空统计');
      await label('确认清空');
      await check("!Object.keys(localStorage).some(k=>k.startsWith('minutes:')) && !!document.querySelector('.history-item')",'independent reset');
      app.exit(0);
    } catch(e) {
      log(e.stack);
      log(await run("document.body.innerText.slice(0,450)"));
      await snap('error');
      app.exit(1);
    }
  });
});
const output = process.argv.includes('--rehearsal') ? 'rehearsal/x64/' : '';
require('../release/'+output+'win-unpacked/resources/app.asar/dist-electron/main.js');
