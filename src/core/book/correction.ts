import { nanoid } from 'nanoid';
import type { BookmarkStoreEntity, BookshelfStoreEntity, TextContentStoreEntity } from '../database/database';

// 校正版尚未入库，所有改动只写入新实体。
export function migrate(old: BookshelfStoreEntity, rows: TextContentStoreEntity[], marks: BookmarkStoreEntity[],
  book: BookshelfStoreEntity, chapters: TextContentStoreEntity[], saved?: BookshelfStoreEntity['anchor'] & { time: number }) {
  const source = new Map(rows.map(row => [row.chapter.url, row]));
  const notes = new Map<string, BookmarkStoreEntity>();
  const skipped: string[] = [];
  const same = (title: string) => chapters.filter(c => c.chapter.title === title);
  function locate(row: TextContentStoreEntity, paragraph: number) {
    const line = paragraph === 0 ? row.chapter.title : row.textContent[paragraph - 1];
    if (!line || line.includes('�')) return;
    const matches = same(row.chapter.title);
    if (!paragraph) return matches.length === 1 ? { row: matches[0], paragraph: 0 } : undefined;
    let found;
    for (const next of matches.length ? matches : chapters) {
      const index = next.textContent.indexOf(line);
      if (index < 0) continue;
      if (found || next.textContent.lastIndexOf(line) !== index) return;
      found = { row: next, paragraph: index + 1 };
    }
    return found;
  }
  const newer = saved && saved.time > old.lastReadTime && old.chapterList[saved.index];
  const pos = newer ? saved : old.anchor;
  const current = source.get(old.chapterList[newer ? saved.index : old.readIndex]?.url);
  let status = '保持未读';
  if (current) {
    const hit = pos && pos.index === current.chapter.index && locate(current, pos.paragraph);
    const candidates = same(current.chapter.title);
    const target = hit ? hit.row : candidates.length === 1 ? candidates[0] : undefined;
    if (target) {
      const index = target.chapter.index;
      const paragraph = hit ? hit.paragraph : 0;
      const offset = paragraph && pos ? pos.offset : 0;
      book.readIndex = index;
      book.anchor = { index, paragraph, offset, inset: 0 };
      const before = book.chapterLengths!.slice(0,index).reduce((a,b) => a+b, 0);
      const chars = target.textContent.slice(0,Math.max(0,paragraph-1)).reduce((n,s) => n+s.length, offset);
      book.readPercent = Math.floor(1000*(before+chars)/Math.max(book.wordCount,1))/10;
      status = target.chapter.title + (paragraph ? ' · 第 ' + paragraph + ' 段' : ' · 仅定位到章首');
    }
  }
  let copied = 0;
  for (const mark of marks) {
    const row = source.get(mark.chapterUrl);
    for (const r of mark.range) {
      const hit = row && locate(row, r.index);
      const text = hit && (hit.paragraph ? hit.row.textContent[hit.paragraph-1] : hit.row.chapter.title);
      const reason = mark.chapterTitle + '「' + r.title.slice(0,24) + '」';
      if (!hit || !text || r.start < 0 || r.end > text.length || r.end <= r.start || text.slice(r.start,r.end) !== r.title) {
        skipped.push(reason + ' 原文变化或位置不唯一');
        continue;
      }
      const {url,title} = hit.row.chapter;
      const note: BookmarkStoreEntity = notes.get(url) || { id:nanoid(), detailUrl:book.detailPageUrl,
        chapterUrl:url, chapterTitle:title, timestamp:mark.timestamp, range:[] };
      if (note.range.some(a => a.index === hit.paragraph && a.start < r.end && a.end > r.start)) {
        skipped.push(reason + ' 与其他选区重叠');
        continue;
      }
      note.range.push({...r, id:nanoid(), index:hit.paragraph});
      notes.set(url,note);
      copied++;
    }
  }
  return { status, copied, skipped, notes:[...notes.values()] };
}
