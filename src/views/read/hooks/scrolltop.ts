import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useBookshelfStore } from '../../../store/bookshelf';
import { useDetailStore } from '../../../store/detail';
import { useSettingsStore } from '../../../store/settings';
import { useScrollTopStore } from '../../../store/scrolltop';
import { useTextContentStore } from '../../../store/text-content';
import { useWindowStore } from '../../../store/window';
import type { BookshelfStoreEntity } from '../../../core/database/database';

export type Position = NonNullable<BookshelfStoreEntity['anchor']>;
export type Hit = Position & { size: number };

export function textRange(el: HTMLElement, offset: number, size = 1) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let start = 0, found = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = start + (node.textContent?.length || 0);
    if (!found && offset < end) {
      range.setStart(node, Math.max(0, offset - start));
      found = true;
    }
    if (found && offset + size <= end) {
      range.setEnd(node, offset + size - start);
      return range;
    }
    start = end;
  }
}

export function useScrollTop(pid: string, detailUrl: string) {
  const shelf = useBookshelfStore(), detail = useDetailStore(), reader = useTextContentStore();
  const settings = useSettingsStore(), win = useWindowStore();
  const main = () => useScrollTopStore().mainElement;
  const key = 'reader-position:' + detailUrl;
  const spread = ref(localStorage.getItem('read-spread') === 'true');
  const page = ref(0), pages = ref(1);
  const stride = () => (document.getElementById('text-content')?.clientWidth || 1) + 48;
  const display = (value: number) => {
    const chapter = document.querySelector<HTMLElement>('#text-content .chapter-block');
    if (!chapter) return;
    pages.value = spread.value ? Math.max(1, Math.ceil((chapter.scrollWidth + 47) / stride())) : 1;
    page.value = Math.max(0, Math.min(pages.value - 1, value));
    chapter.style.transform = spread.value ? 'translateX(' + (-page.value * stride()) + 'px)' : '';
  };
  const lengths = ref<number[]>([]);
  const prefix = computed(() => {
    const sums = [0];
    for (const len of lengths.value) sums.push(sums[sums.length - 1] + len);
    return sums;
  });
  const percent = ref(0), remaining = ref(0);
  const back = ref<Position[]>([]), forward = ref<Position[]>([]);
  let active = true, ready = false, jumping = false;
  let last: Position | undefined;
  let match: Hit | undefined;
  let timer = 0;
  let written = 0;
  const checkpoint = () => {
    if (!last) return;
    written = Date.now();
    try {
      localStorage.setItem(key, JSON.stringify({ ...last, time: written, percent: percent.value }));
    } catch { /* IndexedDB 仍会保存 */ }
  };
  const block = (index: number) => main().querySelector<HTMLElement>('.chapter-block[data-chapter-index="' + index + '"]');
  const capture = (): Position | undefined => {
    const index = reader.currentChapter?.index;
    if (index == null) return;
    const chapter = block(index);
    if (!chapter) return;
    const top = main().getBoundingClientRect().top;
    const rows = chapter.children;
    if (spread.value) {
      const edge = document.getElementById('text-content')!.getBoundingClientRect().left - 1;
      let low = 0, high = rows.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        const fragments = rows[mid].getClientRects();
        if (fragments[fragments.length - 1]?.right <= edge) low = mid + 1;
        else high = mid;
      }
      const row = rows[low] as HTMLElement;
      if (!row) return;
      let a = 0, b = Math.max(0, (row.textContent?.length || 0) - 1);
      while (a < b) {
        const mid = (a + b) >> 1;
        if ((textRange(row, mid)?.getBoundingClientRect().right || 0) <= edge) a = mid + 1;
        else b = mid;
      }
      return { index, paragraph: low, offset: a, inset: 0 };
    }
    let lo = 0, hi = rows.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (rows[mid].getBoundingClientRect().bottom <= top) lo = mid + 1;
      else hi = mid;
    }
    const row = rows[lo] as HTMLElement;
    if (!row) return;
    let offset = 0, end = Math.max(0, (row.textContent?.length || 0) - 1);
    if (row.getBoundingClientRect().top < top) {
      while (offset < end) {
        const mid = (offset + end) >> 1;
        if ((textRange(row, mid)?.getBoundingClientRect().bottom || 0) < top + 2) offset = mid + 1;
        else end = mid;
      }
    }
    const inset = (textRange(row, offset)?.getBoundingClientRect().top ?? row.getBoundingClientRect().top) - top;
    return { index, paragraph: lo, offset, inset };
  };

  const highlight = () => {
    CSS.highlights.delete('result');
    if (!match) return;
    const row = block(match.index)?.children[match.paragraph] as HTMLElement;
    const range = row && textRange(row, match.offset, match.size);
    if (range) CSS.highlights.set('result', new Highlight(range));
  };
  const restore = (p: Position) => {
    const row = block(p.index)?.children[p.paragraph] as HTMLElement;
    if (!row) return;
    if (spread.value) {
      display(0);
      const left = textRange(row, p.offset)?.getBoundingClientRect().left ?? row.getClientRects()[0]?.left;
      const origin = document.getElementById('text-content')!.getBoundingClientRect().left;
      display(Math.floor((left - origin + 1) / stride()));
      return;
    }
    const rect = textRange(row, p.offset)?.getBoundingClientRect() || row.getBoundingClientRect();
    main().scrollTop += rect.top - main().getBoundingClientRect().top - p.inset;
  };
  const update = () => {
    if (!ready || jumping || !active) return;
    const p = capture();
    if (!p) return;
    last = p;
    const chapter = block(p.index)!;
    const el = main();
    const atEnd = spread.value ? page.value === pages.value - 1 : el.scrollTop + el.clientHeight >= el.scrollHeight - 2 &&
      !chapter.nextElementSibling && (el.scrollTop > 0 || p.index === lengths.value.length - 1);
    let chars = p.paragraph ? p.offset : 0;
    for (let i = 1; i < p.paragraph; i++) chars += chapter.children[i].textContent?.length || 0;
    const len = lengths.value[p.index] || 0;
    if (atEnd) chars = len;
    const total = prefix.value.at(-1) || 0;
    remaining.value = Math.max(0, total - (prefix.value[p.index] || 0) - chars);
    percent.value = total ? Math.floor(1000 * (total - remaining.value) / total) / 10 : 0;
    win.readProgress = settings.options.enableChapterProgress ? (len ? 100 * chars / len : 0) : percent.value;
    if (Date.now() - written > 450) checkpoint();
  };
  const save = () => {
    if (!ready || !last || jumping) return;
    const { index } = last;
    const top = main().getBoundingClientRect().top - (block(index)?.getBoundingClientRect().top || 0);
    return shelf.updateReadProgress(pid, detailUrl, index, Math.max(0, top), last, percent.value,
      lengths.value.length ? lengths.value : undefined);
  };
  const flush = async () => {
    if (!ready || jumping) throw Error('章节加载中');
    clearTimeout(timer);
    if (!capture()) throw Error('位置不可用');
    update();
    if (!last) throw Error('位置不可用');
    checkpoint();
    await save();
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => { update(); save(); }, 350);
  };
  const load = async (book: BookshelfStoreEntity, index: number, resume: boolean) => {
    lengths.value = book.chapterLengths || [];
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const newer = resume && saved && saved.time > book.lastReadTime && book.chapterList[saved.index];
    const target = newer ? saved.index : index;
    const pos = newer ? saved : book.anchor;
    await reader.getTextContent(pid, book.chapterList[target]);
    if (!active) return;
    detail.setCurrentReadIndex(target);
    await nextTick();
    await nextTick();
    if (spread.value) display(0);
    if (pos?.index === target) restore(pos);
    else if (spread.value) display(0);
    else main().scrollTop = target === book.readIndex ? book.readScrollTop || 0 : 0;
    ready = true;
    if (!lengths.value.length) {
      const rows = await GLOBAL_DB.store.textContentStore.getByPidAndDetailUrl(pid, detailUrl);
      if (!active) return;
      const sizes = new Map(rows?.map(row => [row.chapter.url, row.textContent.reduce((n,t) => n + t.length, 0)]));
      lengths.value = book.chapterList.map(c => sizes.get(c.url) || 0);
    }
    update();
    save();
  };
  const remember = () => {
    const p = capture();
    if (p) {
      back.value.push(p);
      if (back.value.length > 100) back.value.shift();
      forward.value = [];
    }
  };
  const jump = async (target: Position | Hit, history = true) => {
    if (jumping || reader.isRunningGetTextContent) return;
    if (history) remember();
    jumping = true;
    try {
      if (reader.currentChapter?.index !== target.index) await reader.goToChapter(target.index);
      await nextTick();
      if (!active) return;
      if (!spread.value && target.paragraph === 0 && target.inset === 0) main().scrollTop = 0;
      else restore(target);
      match = 'size' in target ? target : undefined;
      highlight();
    } finally {
      jumping = false;
      if (active) { update(); schedule(); }
    }
  };
  const travel = (reverse: boolean) => {
    const p = capture();
    if (!p || jumping || reader.isRunningGetTextContent) return;
    const target = (reverse ? back : forward).value.pop();
    if (!target) return;
    (reverse ? forward : back).value.push(p);
    void jump(target, false);
  };
  const turn = (value: number) => {
    display(value);
    update();
    schedule();
  };
  const reflow = () => {
    if (last && !jumping && ready && active) restore(last);
  };
  watch(() => [settings.readStyle, settings.options.indent], reflow, { deep: true, flush: 'post' });
  onMounted(() => {
    main().addEventListener('scroll', schedule);
    window.addEventListener('resize', reflow);
    window.addEventListener('beforeunload', checkpoint);
  });
  onBeforeUnmount(() => {
    clearTimeout(timer);
    update();
    save();
    active = false;
    main().removeEventListener('scroll', schedule);
    window.removeEventListener('resize', reflow);
    window.removeEventListener('beforeunload', checkpoint);
    CSS.highlights.delete('result');
  });
  return { flush, spread, page, pages, capture, restore, display, turn, schedule, reflow, load, update, percent, remaining, travel, back, forward, remember, jump, highlight };
}
