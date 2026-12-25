const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const worker = fs.readFileSync('src/core/book/txt-parser/worker/parse.ts', 'utf8');
const js = ts.transpile(worker, { target: ts.ScriptTarget.ES2022 });
function parse(content, preview = false, maxLines = 300) {
  let message;
  const self = { postMessage(value) { message = structuredClone(value); } };
  vm.runInNewContext(js, { self });
  self.onmessage({ data: { action: 'chapters', source: '^第.章.*$', flags: 'gm', content, preview, maxLines } });
  assert.equal(message.error, undefined);
  return message.result;
}

test('无标题文本按非空行切分，预览与导入一致', () => {
  const input = '甲\r\n\r\n乙\n丙';
  const chapters = parse(input, false, 2);
  assert.deepEqual(chapters.map(c => c.contents), [['甲', '乙'], ['丙']]);
  assert.deepEqual(parse(input, true, 2), chapters.map(c => c.title));
  assert.deepEqual(parse('  \n'), []);
});

test('保留首行标题、同名章节和正文中的章名', () => {
  const title = '第一章 [春]';
  assert.deepEqual(parse(title + '\r\n提到第一章 [春]\r\n' + title + '\n乙'), [
    { title, contents: ['提到第一章 [春]'] }, { title, contents: ['乙'] }
  ]);
});

test('保留前言与文件末尾没有换行的标题', () => {
  assert.deepEqual(parse('序言文字\n第一章 标题'), [
    { title: '前言', contents: ['序言文字'] }, { title: '第一章 标题', contents: [] }
  ]);
});
