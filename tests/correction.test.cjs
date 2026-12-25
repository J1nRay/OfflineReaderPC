const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const api = {};
new Function('exports','require', ts.transpile(fs.readFileSync('src/core/book/correction.ts','utf8'), {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS
}))(api,require);

const row = (index, title, ...textContent) => ({chapter:{url:'new'+index,index,title},textContent});
const original = row(0,'第三十章','排行榜','无帮派','无帮派');
const book = {chapterList:[original.chapter],readIndex:0,anchor:{index:0,paragraph:1,offset:1},lastReadTime:10};
const marks = [{chapterUrl:'new0',chapterTitle:'第三十章',range:['排行榜','无帮派'].map((title,i)=>({
  index:i+1,start:0,end:3,title,content:'笔记',timestamp:1
}))}];
function migrate(...rows) {
  const next={readIndex:-1,wordCount:30,detailPageUrl:'copy',chapterLengths:rows.map(r=>r.textContent.join('').length)};
  const before=JSON.stringify([book,marks]);
  const result=api.migrate(book,[original],marks,next,rows);
  assert.equal(JSON.stringify([book,marks]),before);
  return {...result,next};
}
test('新增前言后迁移唯一段落，重复原文留在原书',()=>{
  const {notes,next,skipped}=migrate(row(0,'前言','序'),row(1,'第三十章','新增',...original.textContent));
  assert.equal(next.anchor.index,1);
  assert.equal(next.anchor.paragraph,2);
  assert.equal(next.anchor.offset,1);
  assert.equal(notes[0].range[0].content,'笔记');
  assert.equal(notes[0].chapterUrl,'new1');
  assert.equal(skipped.length,1);
});
test('无法匹配段落时回唯一章首，同名多章则保持未读',()=>{
  const a=row(0,'第三十章','已修复');
  assert.equal(migrate(a).next.anchor.paragraph,0);
  assert.equal(migrate(a).notes.length,0);
  assert.equal(migrate(a,row(1,'第三十章','另一段')).next.readIndex,-1);
});
