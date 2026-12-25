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

test('跨年、跨日、旧版秒数、排序、关闭与休眠',()=>{
  const localStorage = { 'minutes:2025-12-31':'120','minutes:2026-01-01:b':'75' };
  Object.defineProperties(localStorage,{
    getItem:{value:k=>localStorage[k]},
    setItem:{value:(k,v)=>localStorage[k]=v}
  });
  const {recordReading,readStats,summarize,statsOff}=load('src/core/reading-stats.ts',{localStorage},{});
  const midnight=new Date(2026,0,1).getTime();
  recordReading('a',midnight-2000,midnight+3000);
  recordReading('a',midnight,midnight+120000);
  localStorage[statsOff]='1';
  recordReading('a',midnight,midnight+5000);
  const dec=summarize(readStats(),'2025-12-01','2025-12-31');
  assert.equal(dec.legacy,120);
  assert.equal(dec.total,122);
  const jan=summarize(readStats(),'2026-01-01','2026-01-31');
  assert.equal(jan.total,78);
  assert.equal(jan.books[0][0],'b');
  assert.equal(jan.days.size,1);
});
