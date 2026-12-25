import { unzipSync } from 'fflate';
import { BookParser, type Chapter } from './book-parser';

function xml(bytes: Uint8Array, name: string) {
  if (!bytes) throw new Error('EPUB 缺少文件：' + name);
  const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' :
    bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : 'utf-8';
  const source = new TextDecoder(encoding).decode(bytes).replaceAll('&nbsp;', '&#160;');
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('无法解析 EPUB 文档：' + name);
  return doc;
}
function resolve(base: string, ref: string) {
  const url = new URL(ref, new URL(base, 'https://epub.invalid/'));
  if (url.origin !== 'https://epub.invalid') throw new Error('不支持远程 EPUB 资源');
  return decodeURIComponent(url.pathname.slice(1));
}
const nodes = (doc: Document, tag: string) => Array.from(doc.getElementsByTagNameNS('*', tag));
const first = (doc: Document, tag: string) => nodes(doc, tag)[0]?.textContent?.trim() || '';

/** 仅处理内存中的 XML，不把书籍中的脚本、样式、外部链接或 HTML 插入阅读窗口。 */
export class Epub extends BookParser {
  readonly encoding = 'EPUB';
  private chapters: Chapter[] = [];
  private name = '';
  private author = '';
  private intro = '';
  private cover?: string;
  async getBookName() { return this.name; }
  async getAuthor() { return this.author; }
  async getIntro() { return this.intro; }
  async getCoverImageUrl() { return this.cover; }
  async getChapterList() { return this.chapters; }
  async getChapterTitleList() { return this.chapters.map(c => c.title); }

  static async load(input: Uint8Array | ArrayBuffer) {
    const book = new Epub();
    let total = 0;
    const entries = unzipSync(new Uint8Array(input), { filter(entry) {
      if (!/\.(xml|opf|ncx|x?html?|jpe?g|png|webp)$/i.test(entry.name)) return false;
      if (entry.originalSize > 32 * 1024 ** 2 || (total += entry.originalSize) > 256 * 1024 ** 2)
        throw new Error('EPUB 解压内容过大');
      return true;
    } });
    const file = (name: string) => xml(entries[name], name);
    const pkg = nodes(file('META-INF/container.xml'), 'rootfile')[0]?.getAttribute('full-path');
    if (!pkg) throw new Error('EPUB 缺少书籍清单');
    const opf = file(decodeURIComponent(pkg));
    book.name = first(opf, 'title');
    book.author = nodes(opf, 'creator').map(n => n.textContent?.trim()).filter(Boolean).join('、');
    book.intro = first(opf, 'description');
    const manifest = new Map(nodes(opf, 'item').map(item => [item.getAttribute('id'), item]));
    const items = [...manifest.values()];
    const pathOf = (item: Element) => resolve(pkg, item.getAttribute('href') || '');
    const coverId = nodes(opf, 'meta').find(n => n.getAttribute('name') === 'cover')?.getAttribute('content');
    const cover = items.find(i => i.getAttribute('properties')?.split(/\s+/).includes('cover-image')) ||
      manifest.get(coverId || 'cover') || items.find(i => /cover\.(jpe?g|png|webp)$/i.test(i.getAttribute('href') || ''));
    if (cover) {
      const mime = cover.getAttribute('media-type') || '';
      const data = entries[pathOf(cover)];
      if (/^image\/(png|jpeg|webp)$/.test(mime) && data && data.length < 5 * 1024 ** 2)
        book.cover = 'data:' + mime + ';base64,' + Buffer.from(data).toString('base64');
    }

    const titles = new Map<string, string>();
    const nav = items.find(i => i.getAttribute('properties')?.split(/\s+/).includes('nav'));
    const ncx = items.find(i => i.getAttribute('media-type') === 'application/x-dtbncx+xml');
    for (const toc of [nav, ncx]) {
      if (!toc) continue;
      const path = pathOf(toc);
      if (!entries[path]) continue;
      const doc = file(path);
      for (const link of nodes(doc, toc === nav ? 'a' : 'content')) {
        const href = link.getAttribute(toc === nav ? 'href' : 'src');
        const title = (toc === nav ? link : link.parentElement?.querySelector('text'))?.textContent?.trim();
        if (!href || !title || /^(?:[a-z]+:|\/\/)/i.test(href)) continue;
        const key = resolve(path, href);
        if (!titles.has(key)) titles.set(key, title);
      }
    }
    const encrypted = new Set<string>();
    if (entries['META-INF/encryption.xml']) {
      for (const n of nodes(file('META-INF/encryption.xml'), 'CipherReference')) {
        encrypted.add(resolve('', n.getAttribute('URI') || ''));
      }
    }
    let seq = 0;
    for (const spine of nodes(opf, 'itemref')) {
      const item = manifest.get(spine.getAttribute('idref'));
      if (!item || spine.getAttribute('linear') === 'no' || item === nav) continue;
      const path = pathOf(item);
      if (encrypted.has(path)) throw new Error('不支持加密的 EPUB 正文');
      const doc = file(path);
      for (const n of doc.querySelectorAll('script,style,iframe,object,svg,nav,rt,rp,[hidden]')) n.remove();
      const body = nodes(doc, 'body')[0];
      if (!body) continue;
      const heading = body.querySelector('h1,h2,h3,h4,h5,h6');
      const title = titles.get(path) || heading?.textContent?.trim() || first(doc, 'title') || '第' + (book.chapters.length + 1) + '章';
      if (heading?.textContent?.trim() === title) heading.remove();
      for (const node of body.querySelectorAll('br,p,div,li,section,blockquote,h1,h2,h3,h4,h5,h6,tr,pre')) {
        if (node.localName !== 'br') node.before('\n');
        node.after('\n');
      }
      const contents = (body.textContent || '').split(/\r?\n/).map(t => t.trim()).filter(Boolean);
      if (contents.length) book.chapters.push({ title, contents });
      if (++seq % 12 === 0) await new Promise(r => setTimeout(r, 0));
    }
    if (!book.chapters.length) throw new Error('未找到可阅读的文字章节，暂不支持纯图片 EPUB');
    return book;
  }
}
