export const statsOff = 'reading-stats-disabled';
export const dayKey = (date: Date) => date.toLocaleDateString('sv-SE');

// 旧版 minutes:日期 的单位也是秒，无法反推书名。
export function recordReading(id: string, start: number, end: number) {
  if (!id || end <= start || end - start > 6500 || localStorage.getItem(statsOff)) return;
  const date = new Date(start);
  const midnight = new Date(start).setHours(24, 0, 0, 0);
  const key = 'minutes:' + dayKey(date) + ':' + id;
  const previous = Number(localStorage.getItem(key)) || 0;
  localStorage.setItem(key, String(previous + (Math.min(end, midnight) - start) / 1000));
  if (end > midnight) recordReading(id, midnight, end);
}

export function readStats() {
  const entries = [];
  for (const key of Object.keys(localStorage)) {
    const match = /^minutes:(\d{4}-\d{2}-\d{2})(?::([\w-]+))?$/.exec(key);
    const seconds = Number(localStorage.getItem(key));
    if (match && seconds > 0 && Number.isFinite(seconds))
      entries.push({ day: match[1], book: match[2] || '', seconds });
  }
  return entries;
}

export function summarize(entries: ReturnType<typeof readStats>, from: string, to: string) {
  const days = new Map<string, number>();
  const books = new Map<string, number>();
  let total = 0, legacy = 0;
  for (const {day, book, seconds} of entries) {
    if (day < from || day > to) continue;
    days.set(day, (days.get(day) || 0) + seconds);
    if (book) books.set(book, (books.get(book) || 0) + seconds);
    else legacy += seconds;
    total += seconds;
  }
  return { days, total, legacy, books: [...books].sort((a,b) => b[1] - a[1]) };
}

export function duration(seconds: number) {
  const s = Math.floor(seconds);
  if (!s) return seconds ? '不足 1 秒' : '0 分钟';
  if (s < 60) return s + ' 秒';
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? h + ' 小时' + (m ? ' ' + m + ' 分' : '') : m + ' 分钟';
}
