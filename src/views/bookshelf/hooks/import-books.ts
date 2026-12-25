import { beforeInstall } from '../../../core/update-save';
import { commitImport, scanRecords } from '../../../core/database/library';
import { migrate } from '../../../core/book/correction';
import { useBookmarkStore } from '../../../store/bookmark';
import type { Book } from '../../../store/bookshelf';
import { EventCode } from '../../../../events';
import { computed, markRaw, reactive, ref } from 'vue';
import { nanoid } from 'nanoid';
import { TxtParser, TxtParserType, type Rule, type TxtParseRule } from '../../../core/book/txt-parser';
import type { BookParser } from '../../../core/book/book-parser';
import { useTxtParseRuleStore } from '../../../store/txt-parse-rules';
import { useBookshelfStore } from '../../../store/bookshelf';
import { useMessage } from '../../../hooks/message';
import { FileHandle, showOpenFileDialog } from '../../../core/utils/file';
import { isNull } from '../../../core/is';

/** 编码可选值 */
export const ENCODING_OPTIONS = [
  { label: '自动检测', value: 'auto' },
  { label: 'UTF-8', value: 'utf-8' },
  { label: 'GBK', value: 'gbk' },
  { label: 'GB18030', value: 'gb18030' },
  { label: 'BIG5', value: 'big5' },
  { label: 'UTF-16LE', value: 'utf-16le' },
  { label: 'UTF-16BE', value: 'utf-16be' }
];

export type ImportBook = {
  config?: {encoding:string; rules: Record<string,string>};
  editedName?: boolean;
  editedAuthor?: boolean;
  original?: Book;
  correction?: ReturnType<typeof migrate> & Awaited<ReturnType<BookParser['toDatabaseEntity']>>;
  id: string;
  filename: string;
  bookname: string;
  author: string;
  intro: string;
  chapterTitleList: string[];
  chapterLength: number;
  encoding: string;
  importing: boolean;
  source?: Source;
  trashed?: Book;
  assessment?: { label:string; append:boolean };
  duplicate?: 'copy' | 'append';
  status: { type: 'pending' | 'fulfilled' | 'rejected'; msg?: string };
  /** 抽象基类不含私有成员，避免 Vue UnwrapRef 丢失私有字段导致的类型不兼容 */
  parser: BookParser | null;
};

type Source = { path: string; version: string; trashed?: Book; changed?: boolean };
type Input = { name: string; buffer: () => Promise<ArrayBuffer | Uint8Array>; source?: Source };

/** 本地书籍导入流程 */
export const useImportBooks = (options?: { getTargetGroupId?: () => string }) => {
  const message = useMessage();
  const txtParseRuleStore = useTxtParseRuleStore();
  const bookshelf = useBookshelfStore();

  const visible = ref(false);
  const isLoading = ref(false);
  const books = ref<ImportBook[]>([]);
  beforeInstall(() => {
    if (isLoading.value || visible.value || books.value.some(book => book.importing)) throw Error('导入中');
  });
  const folder = ref(localStorage.getItem('library-folder') || '');
  const hasTxt = computed(() => books.value.some(b => !/\.epub$/i.test(b.filename)));
  const currentIndex = ref(0);
  const modelEncoding = ref('auto');
  const modelRule = reactive({
    bookname: '',
    author: '',
    intro: '',
    chapterList: ''
  });

  const current = computed(() => books.value[currentIndex.value]);
  const preview = ref<{ title:string; contents:string[] }[]>([]);
  const chapter = ref(0);
  const query = ref('');
  const corrected = ref<Book>();
  const resetPreview = () => { preview.value = []; query.value = ''; chapter.value = 0; };
  const select = (index:number) => {
    resetPreview();
    currentIndex.value = index;
    const config = current.value?.config;
    if (!config) return;
    modelEncoding.value = config.encoding;
    Object.assign(modelRule, config.rules);
  };
  const previewBook = async (index:number) => {
    if (isLoading.value) return;
    select(index);
    const book = current.value;
    if (!book?.parser) return;
    isLoading.value = true;
    try {
      const chapters = book.correction?.textContents;
      preview.value = markRaw(chapters ? chapters.map(c => ({title:c.chapter.title,contents:c.textContent})) :
        await book.parser.getChapterList());
      if (!preview.value.length) message.warning('未找到正文');
    } catch { message.error('无法预览正文'); }
    finally { isLoading.value = false; }
  };
  const prepareCorrection = async (book:ImportBook) => {
    const original = book.original!;
    const old = await bookshelf.getBookshelfEntity(original.pid,original.detailPageUrl);
    if (!old) throw new Error('原书不存在');
    const data = await book.parser!.toDatabaseEntity({bookname:book.bookname,author:book.author,intro:book.intro});
    const rows = await GLOBAL_DB.store.textContentStore.getByPidAndDetailUrl(old.pid,old.detailPageUrl);
    if (!rows || rows.length !== old.chapterList.length) throw new Error('原书缺少章节，无法核对');
    const saved = JSON.parse(localStorage.getItem('reader-position:'+old.detailPageUrl) || 'null');
    const result = migrate(old,rows,useBookmarkStore().getBookmarksByDetailUrl(old.detailPageUrl),
      data.bookshelf,data.textContents,saved);
    book.correction = markRaw({...data,...result});
  };
  const pickRule = (id: string) => txtParseRuleStore.rules.find((r: TxtParseRule) => r.id === id) || null;

  /** 依据当前选择的规则构建解析规则集合 */
  const buildRules = (): Rule => ({
    bookname: pickRule(modelRule.bookname) || undefined,
    author: pickRule(modelRule.author) || undefined,
    intro: pickRule(modelRule.intro) || undefined,
    chapterList: pickRule(modelRule.chapterList) || undefined
  });

  /** 初始化默认规则 */
  const initDefaultRule = () => {
    const rules = txtParseRuleStore.rules;
    const first = (type: TxtParserType) => rules.find(r => r.type === type)?.id || '';
    modelRule.bookname = first(TxtParserType.BOOK_NAME);
    modelRule.author = first(TxtParserType.AUTHOR);
    modelRule.intro = first(TxtParserType.INTRO);
    modelRule.chapterList = first(TxtParserType.CHAPTER_LIST);
    modelEncoding.value = 'auto';
  };

  const previewTitles = (list: string[]) =>
    list.length > 6 ? [...list.slice(0, 3), '···', ...list.slice(-3)] : list;

  /** 解析一本书并生成待导入条目 */
  const createImportBook = async (filename: string, buffer: Uint8Array | ArrayBuffer): Promise<ImportBook> => {
    const base: ImportBook = {
      config: {encoding: modelEncoding.value, rules:{...modelRule}},
      id: nanoid(),
      filename,
      bookname: '',
      author: '',
      intro: '',
      chapterTitleList: [],
      chapterLength: 0,
      encoding: '',
      importing: false,
      status: { type: 'pending' },
      parser: null
    };
    try {
      const parser = /\.epub$/i.test(filename)
        ? await (await import('../../../core/book/epub')).Epub.load(buffer)
        : await TxtParser.loadFromBuffer(buffer, buildRules());
      const [bookname, author, intro, chapterTitleList] = await Promise.all([
        parser.getBookName().catch(() => ''),
        parser.getAuthor().catch(() => ''),
        parser.getIntro().catch(() => ''),
        parser.getChapterTitleList().catch(() => [] as string[])
      ]);
      return {
        ...base,
        bookname: bookname || filename.replace(/\.(txt|text|epub)$/i, ''),
        author: author || '未知',
        intro,
        encoding: parser.encoding,
        parser: markRaw(parser),
        chapterLength: chapterTitleList.length,
        chapterTitleList: previewTitles(chapterTitleList)
      };
    } catch (e: any) {
      GLOBAL_LOG.error('createImportBook', filename, e);
      return { ...base, status: { type: 'rejected', msg: e?.message || String(e) } };
    }
  };

  /** 重新解析选中或全部待导入书籍（规则/编码变更时） */
  const reparse = async (all = false) => {
    if (isLoading.value) return;
    const showing = preview.value.length > 0;
    const search = query.value;
    const previousChapter = chapter.value;
    resetPreview();
    isLoading.value = true;
    try {
      for (const book of all ? books.value : [current.value]) {
        const parser = book.parser as TxtParser | null;
        if (!(parser instanceof TxtParser) || book.status.type === 'fulfilled') continue;
        // 同步当前选中的规则，否则更改规则后不会重新识别
        book.duplicate = undefined;
        book.correction = undefined;
        const decode = book.config?.encoding !== modelEncoding.value || book.status.msg === '请重新解析';
        book.config = {encoding:modelEncoding.value,rules:{...modelRule}};
        book.status = {type:'rejected', msg:'请重新解析'};
        parser.rule = buildRules();
        const target = modelEncoding.value === 'auto' ? '' : modelEncoding.value;
        if (decode) await parser.setEncoding(target);
        book.encoding = parser.encoding;
        if (!book.editedName) book.bookname = (await parser.getBookName().catch(() => '')) || book.filename.replace(/\.(txt|text|epub)$/i, '');
        if (!book.editedAuthor) book.author = (await parser.getAuthor().catch(() => '')) || '未知';
        book.intro = await parser.getIntro().catch(() => '');
        const titles = await parser.getChapterTitleList().catch(() => [] as string[]);
        book.chapterLength = titles.length;
        book.chapterTitleList = previewTitles(titles);
        if (book.original) await prepareCorrection(book);
        else await inspectUpdate(book);
        book.status = { type: 'pending' };
      }
    } catch (e: any) {
      message.error(e?.message || String(e));
    } finally {
      isLoading.value = false;
    }
    if (showing && visible.value) {
      await previewBook(currentIndex.value);
      if (search) query.value = search;
      else if (preview.value[previousChapter]) chapter.value = previousChapter;
    }
  };

  /** 添加文件到待导入列表 */
  const addFiles = async (items: Input[], original?: Book) => {
    const files = items.filter(f => /\.(txt|text|epub)$/i.test(f.name));
    if (files.length < 1) {
      message.warning('找不到 TXT 或 EPUB 书籍文件');
      return;
    }
    initDefaultRule();
    isLoading.value = true;
    try {
      const list: ImportBook[] = [];
      for (const file of files) {
        try {
          const book = await createImportBook(file.name, await file.buffer());
          book.source = file.source;
          book.trashed = file.source?.trashed;
          if (!original) await inspectUpdate(book);
          list.push(book);
        } catch { message.warning('无法读取 ' + file.name); }
      }
      if (!list.length) return;
      if (original) {
        const book = list[0];
        if (!book.parser || /\.epub$/i.test(book.filename)) return message.error('请选择原始 TXT');
        Object.assign(book,{original,bookname:original.bookname+'（校正版）',author:original.author,
          editedName:true,editedAuthor:true});
        await prepareCorrection(book);
      }
      books.value = list;
      select(Math.max(0,list.findIndex(b => b.parser instanceof TxtParser)));
      visible.value = true;
    } finally {
      isLoading.value = false;
    }
  };

  const correct = async (original:Book) => {
    try {
      const [file] = await showOpenFileDialog({multiple:false,excludeAcceptAllOption:true,
        types:[{description:'原始 TXT',accept:{'text/plain':['.txt','.text']}}]});
      if (file) await addFiles([{name:file.name,buffer:()=>file.buffer()}],original);
    } catch (e:any) { if (e.name !== 'CanceledError') message.error(e.message); }
  };
  /** 打开文件选择对话框 */
  const openBookFile = () => {
    if (isLoading.value || visible.value) return;
    showOpenFileDialog({
      multiple: true,
      excludeAcceptAllOption: true,
      types: [{ description: 'TXT / EPUB 电子书', accept: { 'text/plain': ['.txt', '.text'], 'application/epub+zip': ['.epub'] } }]
    })
      .then(async handles => {
        await addFiles(handles.map(h => ({ name: h.name, buffer: () => h.buffer() })));
      })
      .catch(e => {
        if (e?.name === 'CanceledError') return;
        message.error(e?.message || String(e));
      });
  };

  /** 拖拽文件导入 */
  const fileDragChange = async (files: File[]) => {
    await addFiles(files.map(f => ({ name: f.name, buffer: () => f.arrayBuffer() })));
  };

  const scan = async (choose = false) => {
    if (isLoading.value || visible.value) return;
    isLoading.value = true;
    try {
      if (!folder.value || choose) {
        const selected = await GLOBAL_IPC.invoke(EventCode.CHOOSE_FOLDER);
        if (!selected) return;
        folder.value = selected;
        localStorage.setItem('library-folder', selected);
      }
      const { files, skipped }: { files: Source[]; skipped: number } =
        await GLOBAL_IPC.invoke(EventCode.SCAN_FOLDER, folder.value);
      const scanCache = scanRecords();
      const changed = files.filter(f => {
        const old = scanCache[f.path];
        const linked = old && bookshelf._books.get(old.id);
        if (linked?.deletedAt) {
          f.trashed = linked;
          f.changed = old.version !== f.version;
          return true;
        }
        return !linked || old.version !== f.version;
      });
      if (skipped) message.warning('有 ' + skipped + ' 项不可访问，已跳过');
      if (!changed.length) return message.info('扫描完成，未发现新增或变更的书籍');
      await addFiles(changed.map(source => {
        const file = new FileHandle(source.path);
        return { name: file.name, source, buffer: () => file.buffer() };
      }));
    } catch { message.error('扫描失败，请检查文件夹是否存在并有读取权限'); }
    finally { isLoading.value = false; }
  };
  const unlink = () => {
    folder.value = '';
    localStorage.removeItem('library-folder');
  };

  const duplicates = (name: string) => bookshelf.books.filter(b => b.bookname === name.trim());

  // 预览和提交用同一套校验，防止确认前目标书发生变化。
  const compare = async (target:Book, incoming: {title:string; contents:string[]}[]) => {
    const old = await bookshelf.getBookshelfEntity(target.pid, target.detailPageUrl);
    if (!old) throw new Error('找不到原书');
    const rows = await GLOBAL_DB.store.textContentStore.getByPidAndDetailUrl(old.pid,old.detailPageUrl);
    const size = old.chapterList.length;
    if (rows?.length !== size || rows.some(r => {
      const next = incoming[r.chapter.index];
      return !next || old.chapterList[r.chapter.index]?.url !== r.chapter.url ||
        r.chapter.title !== next.title || r.textContent.length !== next.contents.length ||
        r.textContent.some((line,i) => line !== next.contents[i]);
    })) throw new Error('旧正文或目录有变化，请另存副本');
    if (size === incoming.length) throw new Error('内容相同，无新增章节');
    return old;
  };

  const inspectUpdate = async (book:ImportBook) => {
    if (!book.parser || book.original || book.status.type === 'fulfilled') return;
    const matches = duplicates(book.bookname);
    const state = reactive({label:'正在核对…',append:false});
    book.assessment = state;
    if (!matches.length) { state.label = '新书'; return; }
    if (matches.length !== 1) { state.label = '多本同名，无法追加'; return; }
    try {
      const incoming = await book.parser.getChapterList();
      const old = await compare(matches[0],incoming);
      state.label = '可追加 ' + (incoming.length - old.chapterList.length) + ' 章';
      state.append = true;
    } catch (e) { state.label = e instanceof Error ? e.message : '核对失败，请另存副本'; }
  };

  /** 导入单本书 */
  const importBook = async (book: ImportBook) => {
    if (isNull(book.parser)) {
      message.error('书籍解析失败，无法导入');
      return;
    }
    if (!book.bookname.trim()) {
      message.warning('请输入书名');
      return;
    }
    if (book.status.msg === '请重新解析') return message.warning('请先重新解析');
    book.importing = true;
    try {
      if (book.original) {
        if (!book.correction) throw new Error('请重新核对迁移预览');
        const {bookshelf:entity,textContents,notes} = book.correction;
        entity.bookname = book.bookname.trim();
        entity.author = book.author.trim() || '未知';
        entity.searchIndex = entity.bookname+' '+entity.author;
        entity.groupId = book.original.groupId;
        entity.coverImageUrl = book.original.coverImageUrl;
        await commitImport(entity,textContents,notes);
        bookshelf.cache(entity);
        for (const note of notes) useBookmarkStore()._bookmarks.set(note.id,note);
        corrected.value = bookshelf._books.get(entity.id);
        book.status = {type:'fulfilled'};
        return;
      }
      const { bookshelf: entity, textContents } = await book.parser.toDatabaseEntity({
        bookname: book.bookname.trim(),
        author: book.author.trim() || '未知',
        intro: book.intro
      });
      // 在书架当前选中的分组内导入时，书籍直接归属该分组
      entity.groupId = options?.getTargetGroupId?.() || '';
      let importedId = entity.id;
      const matches = duplicates(book.bookname);
      if (matches.length && !book.duplicate) throw new Error('已存在同名书，请选择处理方式');
      if (book.duplicate === 'append') {
        if (matches.length !== 1) throw new Error('无法确定要更新的书籍');
        const old = await compare(matches[0],textContents.map(r => ({title:r.chapter.title,contents:r.textContent})));
        const size = old.chapterList.length;
        const extra = textContents.slice(size).map(r => ({ ...r, detailUrl: old.detailPageUrl }));
        const updated = { ...old, chapterList: [...old.chapterList, ...entity.chapterList.slice(size)],
          chapterLengths: entity.chapterLengths, latestChapterTitle: entity.latestChapterTitle,
          wordCount: entity.wordCount, readPercent: old.readPercent == null ? undefined :
            Math.floor(old.readPercent * old.wordCount * 10 / Math.max(1, entity.wordCount)) / 10 };
        await commitImport(updated, extra, [], true);
        bookshelf.cache(updated);
        importedId = updated.id;
      } else {
        await commitImport(entity, textContents);
        bookshelf.cache(entity);
      }
      book.status = { type: 'fulfilled' };
      if (book.source) {
        const scanCache = scanRecords();
        scanCache[book.source.path] = { id: importedId, version: book.source.version };
        try { localStorage.setItem('library-scan', JSON.stringify(scanCache)); }
        catch { message.warning('导入成功，扫描记录未保存'); }
      }
    } catch (e: any) {
      GLOBAL_LOG.error('importBook', book.filename, e);
      book.status = { type: 'rejected', msg: e?.message || String(e) };
    } finally {
      book.importing = false;
    }
  };

  /** 导入全部 */
  const importAll = async () => {
    if (books.value.some(b => b.trashed)) {
      message.warning('请先还原回收站中的书籍，或移除不需要的条目');
      return;
    }
    if (isLoading.value || books.value.some(b => b.importing)) {
      message.warning('正在执行导入任务');
      return;
    }
    isLoading.value = true;
    try {
      for (const book of books.value) {
        if (book.status.type === 'fulfilled') continue;
        await importBook(book);
      }
      const ok = books.value.filter(b => b.status.type === 'fulfilled').length;
      const fail = books.value.length - ok;
      if (ok > 0 && fail === 0) {
        // 全部导入成功：自动关闭导入窗口
        message.success(`成功导入 ${ok} 本书`);
        closeDialog();
      } else if (ok > 0) {
        message.success(`成功导入 ${ok} 本书，失败 ${fail} 本`);
      } else {
        message.error('导入失败');
      }
    } finally {
      isLoading.value = false;
    }
  };

  /** 移除待导入条目 */
  const removeImportBook = (index: number) => {
    books.value.splice(index, 1);
    if (books.value.length < 1) {
      closeDialog();
      return;
    }
    const next = books.value.findIndex(b => b.parser instanceof TxtParser);
    select(Math.max(0,next));
  };

  const closeDialog = () => {
    if (books.value.some(b => b.importing)) {
      message.warning('正在执行本地书籍导入任务');
      return;
    }
    resetPreview();
    visible.value = false;
    books.value = [];
  };

  return {
    visible,
    isLoading,
    books,
    currentIndex, current, select, preview, query, chapter, previewBook, correct, corrected,
    modelEncoding,
    modelRule,
    inspectUpdate, duplicates, openBookFile, scan, folder, unlink, hasTxt,
    fileDragChange,
    reparse,
    importBook,
    importAll,
    removeImportBook,
    closeDialog
  };
};
