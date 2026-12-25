const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, context, dependencies) {
  const js = ts.transpile(fs.readFileSync(file, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true
  });
  const exports = {};
  vm.runInNewContext(js, {exports, require: id => dependencies[id] || require(id), ...context});
  return exports;
}

test('自动备份到期补做、关闭、手动触发与保留上限', async () => {
  const dir = fs.mkdtempSync(path.resolve('release/rotation-'));
  const folder = path.join(dir,'auto-backups');
  const clock = {now: () => now};
  let now = 1765432100000;
  const {writeBackup} = load('electron/library.ts', {Date:clock}, {
    electron: {app:{getPath:()=>dir}}, '../events':{}
  });
  const data = {format:'OfflineReader/1', books:[{id:'x'}]};
  const {runBackup,intervalHours,lastBackup,backupError} = load('src/core/database/schedule.ts',{
    Date:clock,localStorage:{getItem:()=>null,setItem(){}},
    GLOBAL_IPC:{invoke:(_,json)=>writeBackup(json)}
  },{
    vue:require('vue'), '../../../events':{EventCode:{}},
    './library':{snapshot:async()=>data,validate:x=>x},
    '../../hooks/message': {useMessage:()=>({success(){},info(){},error(){}})}
  });
  const names=()=>fs.readdirSync(folder).filter(name=>name.startsWith('reader-auto-'));
  await runBackup();
  assert.equal(lastBackup.value,now);
  fs.writeFileSync(path.join(folder,'manual.json'),'preserve');
  now+=3600000;
  await runBackup();
  assert.equal(names().length,1);
  intervalHours.value=0;
  now+=86400000;
  await runBackup();
  assert.equal(names().length,1);
  await runBackup(true);
  assert.equal(names().length,2);
  intervalHours.value=1;
  for(let i=0;i<9;i++) {
    now+=3600000;
    await runBackup();
  }
  assert.equal(backupError.value,'');
  assert.equal(names().length,7);
  assert.equal(names()[0], 'reader-auto-'+(now-6*3600000)+'.json');
  assert.equal(fs.readFileSync(path.join(folder,'manual.json'),'utf8'),'preserve');
  data.books=[];
  now+=3600000;
  await runBackup();
  assert.equal(lastBackup.value,now-3600000);
  for(const file of [...names(),'manual.json']) fs.unlinkSync(path.join(folder,file));
  fs.rmdirSync(folder);
  fs.rmdirSync(dir);
});
