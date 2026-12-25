/** 默认封面（内联 SVG，避免引入二进制资源） */
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2b5fa8"/>
      <stop offset="1" stop-color="#16294a"/>
    </linearGradient>
  </defs>
  <rect width="300" height="400" fill="url(#g)"/>
  <rect x="30" y="30" width="240" height="340" rx="16" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="3"/>
  <path d="M150 150c-16-12-40-16-58-16v130c18 0 42 4 58 16 16-12 40-16 58-16V134c-18 0-42 4-58 16z" fill="none" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
  <path d="M150 150v130" stroke="#ffffff" stroke-width="5"/>
  <text x="150" y="322" font-size="22" fill="#ffffff" text-anchor="middle" font-family="sans-serif" opacity="0.9">OfflineReader</text>
</svg>`;

export const DEFAULT_COVER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

/** 为没有自定义封面的本地书生成稳定的书衣，沿用旧版占位图识别已有书籍。 */
export function bookCover(book: { coverImageUrl?: string; bookname: string }) {
  if (book.coverImageUrl && book.coverImageUrl !== DEFAULT_COVER) return book.coverImageUrl;
  const chars = Array.from(book.bookname.trim() || '无题');
  const palette = ['#215755', '#414965', '#88533e', '#42644f', '#704656', '#38586f'];
  const hash = chars.reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 0);
  const lines = chars.slice(0, 24);
  if (chars.length > 24) lines[23] = '…';
  const escape = (line: string) => line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const size = chars.length > 16 ? 24 : chars.length > 9 ? 31 : 38;
  const cover = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400">
    <rect width="300" height="400" fill="${palette[hash % palette.length]}"/>
    <path d="M20 0V400" stroke="#000" opacity=".16" stroke-width="8"/>
    <path d="M26 0V400M52 50H258" stroke="#fff" opacity=".35"/>
    <circle cx="214" cy="306" r="34" fill="#f5cf92"/>
    <path d="M0 360Q85 247 190 325T330 295V400H0" fill="#fff" opacity=".23"/>
    <path d="M0 320Q90 398 205 337T310 338V400H0" fill="#102421" opacity=".44"/>
    <text fill="#fff8e9" font-size="${size}" font-family="Microsoft YaHei, sans-serif" font-weight="bold">
    ${Array.from({length: Math.ceil(lines.length / 6)}, (_, i) =>
      `<tspan x="51" y="${108 + i * 46}">${escape(lines.slice(i*6,i*6+6).join(''))}</tspan>`).join('')}
    </text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cover);
}
