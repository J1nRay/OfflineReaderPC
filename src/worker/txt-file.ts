import fs from 'fs/promises';
import { decode } from 'iconv-lite';
import { detect } from 'jschardet';
import { normalizeTxtSpacing } from '../core/book/spacing';

function decodeText(buf: Buffer, forced?: string) {
  if (forced && forced !== 'auto') return { value: decode(buf, forced), enc: forced };

  // 先识别 BOM，避免 UTF-16 或 UTF-32 文本被误作 ASCII。
  const detected = detect(buf.subarray(0, 64 * 1024)).encoding;
  if (detected && /^UTF-(16|32)/i.test(detected)) {
    return { value: decode(buf, detected), enc: detected };
  }
  // 校验整个文件，防止长 ASCII 文件头掩盖后面的 GBK 正文。
  try {
    return { value: new TextDecoder('utf-8', { fatal: true }).decode(buf), enc: 'utf-8' };
  } catch {
    // GB2312 / CP936 在 iconv-lite 中缺少部分扩展码位，解码失败会吞掉后续字节。
    const enc = !detected || /^(GB2312|GBK|CP936|ASCII|UTF-8)$/i.test(detected) ? 'gb18030' : detected;
    return { value: decode(buf, enc), enc };
  }
}

/** 读取文件（或传入字节）并解码，自动检测编码 */
self.onmessage = async e => {
  try {
    const { path, buffer, encoding } = e.data;
    let buf: Buffer;
    if (path) {
      buf = await fs.readFile(path);
    } else {
      buf = Buffer.from(buffer);
    }
    const { value, enc } = decodeText(buf, encoding);
    const bytes = Uint8Array.from(buf);
    self.postMessage({ result: normalizeTxtSpacing(value), encoding: enc, buffer: bytes }, { transfer: [bytes.buffer] });
  } catch (err: any) {
    self.postMessage({ error: err.message });
  }
};
