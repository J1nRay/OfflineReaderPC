const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const iconv = require('iconv-lite');
const { detect } = require('jschardet');

const self = {};
const compile = file => ts.transpile(fs.readFileSync(file, 'utf8'), {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true
});
const spacing = {};
vm.runInNewContext(compile('src/core/book/spacing.ts'), { exports: spacing });
vm.runInNewContext(compile('src/worker/txt-file.ts'), {
  self, Buffer, TextDecoder, exports: {},
  require: id => id === '../core/book/spacing' ? spacing : require(id)
});
async function read(buffer, encoding) {
  let msg;
  self.postMessage = m => msg = m;
  await self.onmessage({data:{buffer,encoding}});
  assert.equal(msg.error, undefined);
  assert.deepEqual(Buffer.from(msg.buffer), buffer);
  return msg.result;
}
const row = '第一名：姓名隐藏　　15级　　修罗　　　无帮派';
const legacy = text => iconv.encode(text.replaceAll('\u3000', '\uE7FE'), 'gbk');

test('第030章：GB2312 误判时自动解码与手动 GBK 一致', async () => {
  const bytes = legacy(row);
  assert.ok(bytes.includes(Buffer.from('a9a1a9a1', 'hex')));
  assert.equal(detect(bytes).encoding, 'GB2312');
  assert.ok(iconv.decode(bytes, 'gb2312').includes('�々'));
  for (const enc of [undefined, 'gbk', 'gb18030']) assert.equal(await read(bytes, enc), row);
});
test('旧书连续占位符保留间距和字符偏移，其他私用字符保持原样', () => {
  const input = '\uE001' + row.replaceAll('\u3000', '\uE7FE');
  assert.equal(spacing.normalizeTxtSpacing(input), '\uE001' + row);
  assert.equal(spacing.normalizeTxtSpacing(input).length, input.length);
});
test('长 ASCII 文件头、UTF-8、UTF-16 和 BIG5', async () => {
  const intro = 'A'.repeat(70000) + '\n';
  assert.equal(await read(legacy(intro + row)), intro + row);
  assert.equal(await read(Buffer.from(row)), row);
  assert.equal(await read(iconv.encode(row, 'utf16le', {addBOM:true})), row);
  assert.equal(await read(iconv.encode('閱讀測試', 'big5'), 'big5'), '閱讀測試');
});
