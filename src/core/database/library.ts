import { StoreName } from './index';
import type { BookshelfStoreEntity, TextContentStoreEntity, BookmarkStoreEntity, BookGroupStoreEntity } from './database';

type Library = {
  format: 'OfflineReader/1';
  books: BookshelfStoreEntity[];
  chapters: TextContentStoreEntity[];
  notes: BookmarkStoreEntity[];
  groups: BookGroupStoreEntity[];
};
const tables = {
  books: StoreName.BOOKSHELF, chapters: StoreName.TEXT_CONTENT,
  notes: StoreName.BOOKMARK, groups: StoreName.BOOK_GROUP
};
const keys = Object.keys(tables) as (keyof typeof tables)[];
function transaction(write = false) {
  return GLOBAL_DB.store.bookshelfStore.db.transaction(Object.values(tables), write ? 'readwrite' : 'readonly');
}
function complete(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('操作取消，未写入数据'));
  });
}
export async function clearLibrary() {
  const tx = transaction(true);
  const done = complete(tx);
  try {
    for (const table of Object.values(tables)) tx.objectStore(table).clear();
  } catch { tx.abort(); }
  await done;
  localStorage.removeItem('library-scan');
}

export function scanRecords(): Record<string, { id: string; version: string }> {
  try { return JSON.parse(localStorage.getItem('library-scan') || '{}') || {}; }
  catch { return {}; }
}

export async function snapshot() {
  const tx = transaction();
  const result: Library = { format: 'OfflineReader/1', books: [], chapters: [], notes: [], groups: [] };
  for (const key of keys) {
    const request = tx.objectStore(tables[key]).getAll();
    request.onsuccess = () => Object.assign(result, { [key]: request.result });
  }
  await complete(tx);
  return result;
}

export function validate(data: Library) {
  const fail = () => { throw new Error('书库备份格式不正确或内容不完整'); };
  if (data?.format !== 'OfflineReader/1') fail();
  const validId = (s: string) => typeof s === 'string' && /^[\w-]+$/.test(s);
  for (const key of keys) {
    if (!Array.isArray(data[key])) fail();
    const ids = new Set<string>();
    for (const row of data[key]) {
      if (!validId(row.id) || ids.has(row.id)) fail();
      ids.add(row.id);
    }
  }
  const expected = new Map<string, string>();
  for (const book of data.books) {
    if (!validId(book.detailPageUrl) || !book.pid || typeof book.pid !== 'string' ||
        !Array.isArray(book.chapterList) || typeof book.bookname !== 'string' ||
        typeof book.author !== 'string' || typeof book.searchIndex !== 'string' ||
        (book.coverImageUrl && !/^data:image\/(png|jpeg|webp|svg\+xml)[;,]/i.test(book.coverImageUrl))) fail();
    book.chapterList.forEach((chapter, i) => {
      if (i !== chapter.index || typeof chapter.title !== 'string' || !validId(chapter.url) || expected.has(chapter.url)) fail();
      expected.set(chapter.url, book.detailPageUrl);
    });
  }
  const seen = new Set<string>();
  const byBook = new Map(data.books.map(b => [b.detailPageUrl, b]));
  for (const row of data.chapters) {
    const book = byBook.get(row.detailUrl);
    if (!book || row.pid !== book.pid || book.chapterList[row.chapter.index]?.url !== row.chapter.url ||
        seen.has(row.chapter.url) || !Array.isArray(row.textContent) || row.textContent.some(t => typeof t !== 'string')) fail();
    seen.add(row.chapter.url);
  }
  if (expected.size !== seen.size) fail();
  for (const note of data.notes) {
    if (expected.get(note.chapterUrl) !== note.detailUrl || !Array.isArray(note.range) ||
        note.range.some(r => !validId(r.id) || typeof r.title !== 'string' || typeof r.content !== 'string' ||
        ![r.start, r.end, r.index].every(Number.isSafeInteger))) fail();
  }
  for (const group of data.groups) if (typeof group.name !== 'string') fail();
  return data;
}

// 整个操作使用同一个事务，遇到冲突回滚，已有书籍和进度优先。
export async function mergeLibrary(data: Library) {
  validate(data);
  const tx = transaction(true);
  const finished = complete(tx);
  const books = tx.objectStore(tables.books);
  const groups = tx.objectStore(tables.groups);
  const added: Library = { format: data.format, books: [], groups: [], notes: [], chapters: [] };
  const existing = books.getAll();
  const groupIds = groups.getAllKeys();
  groupIds.onsuccess = () => {
    const known = new Set(existing.result.map(b => b.detailPageUrl));
    const groupKeys = new Set(groupIds.result);
    for (const group of data.groups) if (!groupKeys.has(group.id)) {
      groups.add(group);
      added.groups.push(group);
    }
    for (const book of data.books) {
      if (known.has(book.detailPageUrl)) continue;
      books.add(book);
      added.books.push(book);
    }
    for (const row of data.chapters) if (!known.has(row.detailUrl)) tx.objectStore(tables.chapters).add(row);
    for (const note of data.notes) if (!known.has(note.detailUrl)) {
      tx.objectStore(tables.notes).add(note);
      added.notes.push(note);
    }
  };
  await finished;
  if (added.books.length) {
    const cache = scanRecords();
    const restored = new Set(added.books.map(b => b.id));
    for (const path of Object.keys(cache)) if (restored.has(cache[path]?.id)) delete cache[path];
    try { localStorage.setItem('library-scan', JSON.stringify(cache)); }
    catch { localStorage.removeItem('library-scan'); }
  }
  return added;
}

export async function moveToTrash(ids: string[]) {
  const tx = transaction(true);
  const done = complete(tx);
  const store = tx.objectStore(tables.books);
  const changed: BookshelfStoreEntity[] = [];
  const deletedAt = Date.now();
  for (const id of ids) {
    const request = store.get(id);
    request.onsuccess = () => {
      const book = request.result;
      if (!book || book.deletedAt) return tx.abort();
      book.deletedAt = deletedAt;
      store.put(book);
      changed.push(book);
    };
  }
  await done;
  return changed;
}

export async function purge(ids: string[]) {
  const tx = transaction(true);
  const done = complete(tx);
  const urls: string[] = [];
  const books = tx.objectStore(tables.books);
  for (const id of ids) {
    const lookup = books.get(id);
    lookup.onsuccess = () => {
      const book: BookshelfStoreEntity = lookup.result;
      if (!book?.deletedAt) return tx.abort();
      books.delete(id);
      urls.push(book.detailPageUrl);
      for (const [table, index, query] of [
        [tables.chapters, 'index_pid_detailUrl', [book.pid, book.detailPageUrl]],
        [tables.notes, 'index_detailUrl', [book.detailPageUrl]]
      ] as const) {
        const store = tx.objectStore(table);
        const request = store.index(index).getAllKeys([...query]);
        request.onsuccess = () => request.result.forEach(key => store.delete(key));
      }
    };
  }
  await done;
  for (const url of urls) localStorage.removeItem('reader-position:' + url);
}

export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.download = name.replace(/[\\/:*?"<>|]/g, '_');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export async function bookText(pid: string, url: string) {
  const rows = await GLOBAL_DB.store.textContentStore.getByPidAndDetailUrl(pid, url);
  if (!rows?.length) throw new Error('找不到正文');
  return rows.sort((a,b) => a.chapter.index - b.chapter.index)
    .map(r => [r.chapter.title, ...r.textContent].join('\r\n')).join('\r\n\r\n');
}

export async function commitImport(book: BookshelfStoreEntity, chapters: TextContentStoreEntity[], notes: BookmarkStoreEntity[] = [], append = false) {
  const tx = transaction(true);
  const finished = complete(tx);
  try {
    const books = tx.objectStore(tables.books);
    if (append) books.put(book);
    else books.add(book);
    for (const note of notes) tx.objectStore(tables.notes).add(note);
    for (const chapter of chapters) tx.objectStore(tables.chapters).add(chapter);
  } catch {
    tx.abort();
  }
  await finished;
}
