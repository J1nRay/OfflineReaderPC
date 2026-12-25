const chunkArray = <T,>(array: T[], size = 1): T[][] => {
  size = Math.max(Math.ceil(Number(size)), 1);
  const length = array.length;
  if (!length) return [];
  let index = 0;
  let resIndex = 0;
  const result = new Array<T[]>(Math.ceil(length / size));
  while (index < length) {
    result[resIndex++] = array.slice(index, (index += size));
  }
  return result;
};

self.onmessage = e => {
  const { action } = e.data;
  try {
    if (action === 'exec') {
      const { source, flags, content } = e.data;
      const m = new RegExp(source, flags).exec(content);
      self.postMessage({ result: m ? Array.from(m) : null });
      return;
    }
    if (action === 'chapters') {
      const { source, flags, maxLines, preview } = e.data;
      const content: string = e.data.content;
      const chapters: { title: string; contents: string[] }[] = [];
      const append = (title: string, body: string) => {
        const lines = body.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
        const parts = chunkArray(lines, maxLines || 300);
        if (!parts.length && title) parts.push([]);
        parts.forEach((part, i) => chapters.push({
          title: title && !i ? title : '第' + (chapters.length + 1) + '章',
          contents: preview ? [] : part
        }));
      };

      // 按匹配位置截取，避免同名章节、方括号或正文中出现章名时切错位置。
      let start = 0;
      let title = '';
      if (source) {
        const regex = new RegExp(source, flags.includes('g') ? flags : flags + 'g');
        for (const match of content.matchAll(regex)) {
          const heading = match[0].trim();
          if (!heading) continue;
          const offset = match.index!;
          if (title || content.slice(start, offset).trim()) append(title || '前言', content.slice(start, offset));
          title = heading;
          const end = offset + match[0].length;
          start = end + (/^[= \t　]*(?:\r\n?|\n|$)/.exec(content.slice(end))?.[0].length || 0);
        }
      }
      append(title, content.slice(start));
      self.postMessage({ result: preview ? chapters.map(c => c.title) : chapters });
      return;
    }
    throw new Error('unknown action');
  } catch (err: any) {
    self.postMessage({ error: err.message });
  }
};
