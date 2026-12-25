/** 旧版中文 TXT 常用 A9 A1 占位。逐字替换，保留连续间距和书签字符偏移。 */
export const normalizeTxtSpacing = (text: string) => text.replaceAll('\uE7FE', '\u3000');
