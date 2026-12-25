// 在隔离书库用同一份长篇样书对比打包版本。耗时包含界面响应和轮询间隔。
const {app} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const dir = fs.mkdtempSync(path.resolve(__dirname,'../release/perf-'));
app.setPath('userData',dir);
const log = value => fs.appendFileSync(path.join(dir,'checks.txt'),value+'\n');
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
setTimeout(()=>app.exit(2),90000);
app.on('browser-window-created',(_,w)=>{
  const c = w.webContents;
  c.setBackgroundThrottling(false);
  const run = s=>c.executeJavaScript(s);
  const until = async expr=>{
    for(let n=0;n<600;n++){
      if(await run(expr)) return;
      await wait(40);
    }
    throw Error(expr);
  };
  const button = name=>run("[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='"+name+"').click()");
  const measure = async (label,task)=>{
    let peak=0;
    const timer=setInterval(()=>{
      peak=Math.max(peak,app.getAppMetrics().find(m=>m.pid===c.getOSProcessId())?.memory.workingSetSize || 0);
    },30);
    await run('window.lag=0;window.last=performance.now()');
    const start=Date.now();
    await task();
    clearInterval(timer);
    log(label+' '+(Date.now()-start)+'ms peak '+Math.round(peak/1024)+'MiB max tick '+await run('Math.round(window.lag)')+'ms');
  };
  c.once('did-finish-load',async()=>{
    try {
      await until("!!document.querySelector('.bookshelf-view')");
      await run(`localStorage.setItem('backup-hours','0');setInterval(()=>{const now=performance.now();window.lag=Math.max(window.lag,now-window.last);window.last=now},16);void 0`);
      await wait(5400);
      await measure('import',async()=>{
        await run(`(()=>{
          const text=Array.from({length:1000},(_,i)=>'第'+(i+1)+'章 测试样章\\n'+'一段用于统计阅读器性能的测试文字。\\n'.repeat(100)).join('');
          const dt=new DataTransfer();dt.items.add(new File([text],'长篇.txt'));
          document.querySelector('.bookshelf-view').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,cancelable:true}));
        })()`);
        await until("!!document.querySelector('.import-item')");
        await button('导入');
        await until("!!document.querySelector('.book-card')");
      });
      await run("document.querySelector('.book-action.start').click()");
      await until("!!document.querySelector('[title^=全书搜索]')");
      await run("document.querySelector('[title^=全书搜索]').click()");
      await wait(250);
      await measure('search',async()=>{
        await run("const field=document.querySelector('aside input');field.value='测试样章';field.dispatchEvent(new Event('input'));field.form.requestSubmit()");
        await until("document.querySelector('aside small').innerText.includes('共 1000 处')");
      });
      await button('设置');
      await until("!!document.querySelector('.schedule')");
      await measure('backup',async()=>{
        await button('立即备份');
        await until("!!localStorage.getItem('backup-last') && !document.querySelector('.schedule').innerText.includes('备份中')");
      });
      app.exit(0);
    } catch(e){log(e.stack);app.exit(1);}
  });
});
const output = process.argv.includes('--rehearsal') ? 'rehearsal/x64/' : '';
require('../release/'+output+'win-unpacked/resources/app.asar/dist-electron/main.js');
