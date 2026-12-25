<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useShortcutKey } from '../../hooks/shortcut-key';
import { useRouter } from 'vue-router';
import { PagePath } from '../../core/window';
import { useBookshelfStore, type Book } from '../../store/bookshelf';
import { useBookGroupStore, type BookGroup } from '../../store/book-group';
import Menu from '../../components/menu/index.vue';
import MenuItem from '../../components/menu/item.vue';
import { bookText, download, purge, moveToTrash } from '../../core/database/library';
import { useBookmarkStore } from '../../store/bookmark';
import { useTxtParseRuleStore } from '../../store/txt-parse-rules';
import { TxtParserType, type TxtParseRule } from '../../core/book/txt-parser';
import { useDefaultPagination } from '../../hooks/default-pagination';
import { useMessage } from '../../hooks/message';
import { useImportBooks, ENCODING_OPTIONS, type ImportBook } from './hooks/import-books';
import { bookCover } from '../../assets/cover';
import Icon from '../../components/icon/index.vue';
import RcButton from '../../components/button/index.vue';
import RcSelect from '../../components/select/index.vue';
import ParseRuleDialog from '../../components/parse-rule-dialog/index.vue';
import SearchInput from '../../components/search-input/index.vue';
import Pagination from '../../components/pagination/index.vue';
import Dialog from '../../components/dialog/index.vue';

const router = useRouter();
const message = useMessage();
const bookshelf = useBookshelfStore();
const bookGroupStore = useBookGroupStore();
const notes = useBookmarkStore();
const { rules } = storeToRefs(useTxtParseRuleStore());
const { groups } = storeToRefs(bookGroupStore);

const keyword = ref('');

/* ============ 分组 ============ */
/** all = 全部，none = 未分组，其余为分组 ID */
type GroupKey = 'all' | 'none' | string;
const activeGroup = ref<GroupKey>('all');
/** 导入书籍时应归属的分组：查看全部/未分组时视为未分组 */
const importTargetGroupId = () =>
  ['all','none','favorite'].includes(activeGroup.value) ? '' : activeGroup.value;

const {
  visible: importVisible,
  isLoading,
  books: importBooks, inspectUpdate, duplicates, scan, folder, unlink, hasTxt,
  currentIndex, current, select, preview, chapter, query, previewBook, correct, corrected,
  modelEncoding,
  modelRule,
  openBookFile,
  fileDragChange,
  reparse,
  importAll,
  removeImportBook,
  closeDialog
} = useImportBooks({ getTargetGroupId: importTargetGroupId });

const sort = ref(localStorage.getItem('shelf-sort') || 'manual');
const layout = ref(localStorage.getItem('shelf-layout') || 'grid');
const selected = ref<string[]>([]);
const managing = ref(false);
const groupOptions = computed(() => [{value:'', label:'未分组'}, ...groups.value.map(g => ({value:g.id, label:g.name}))]);
const destination = ref('');
const groupBooks = computed<Book[]>(() => {
  const key = activeGroup.value;
  const list = bookshelf.books.filter(b => key === 'all' || (key === 'favorite' ? b.favorite :
    key === 'none' ? !b.groupId : b.groupId === key));
  switch (sort.value) {
    case 'read': return list.sort((a,b) => b.lastReadTime - a.lastReadTime);
    case 'added': return list.sort((a,b) => b.timestamp - a.timestamp);
    case 'name': return list.sort((a,b) => a.bookname.localeCompare(b.bookname, 'zh-CN'));
    case 'length': return list.sort((a,b) => b.wordCount - a.wordCount);
    default: return list;
  }
});
const recent = computed(() => bookshelf.books.filter(b => b.lastReadTime).sort((a,b) => b.lastReadTime - a.lastReadTime)[0]);
const trash = computed(() => [...bookshelf._books.values()].filter(b => b.deletedAt));
const trashVisible = ref(false);
const erase = ref<Book[]>([]);
const purging = ref(false);
const restore = async (book: Book) => {
  if (purging.value) return;
  await bookshelf.updateFields(book.id, { deletedAt: 0, groupId: groups.value.some(g => g.id === book.groupId) ? book.groupId : '' });
  message.success('已还原到书架');
};
const restoreScanned = async (item: ImportBook, index: number) => {
  if (!item.trashed || isLoading.value) return;
  isLoading.value = true;
  try {
    await restore(item.trashed);
    if (bookshelf._books.get(item.trashed.id)?.deletedAt) return;
    item.trashed = undefined;
    if (!item.source?.changed) removeImportBook(index);
    else await inspectUpdate(item);
  } catch { message.error('还原失败，原书仍在回收站'); }
  finally { isLoading.value = false; }
};
const destroy = async () => {
  if (purging.value || !erase.value.length) return;
  const targets = erase.value;
  purging.value = true;
  try {
    await purge(targets.map(b => b.id));
    for (const book of targets) {
      bookshelf._books.delete(book.id);
      for (const b of notes.getBookmarksByDetailUrl(book.detailPageUrl)) notes._bookmarks.delete(b.id);
    }
    message.success('已永久删除 ' + targets.length + ' 本书');
    erase.value = [];
  } catch {
    message.error('未能清除，请刷新书库后重试');
  } finally {
    purging.value = false;
  }
};
const menuBook = ref<Book>();
const editor = ref<Book>();
const editBook = (book: Book) => editor.value = { ...book };
const saveBook = async () => {
  const b = editor.value;
  if (!b || !b.bookname.trim()) return message.warning('请填写书名');
  await bookshelf.updateFields(b.id, { bookname: b.bookname.trim(), author: b.author.trim(),
    coverImageUrl: b.coverImageUrl, groupId: b.groupId, searchIndex: b.bookname.trim() + ' ' + b.author.trim() });
  editor.value = undefined;
};
const cover = async (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file || !editor.value) return;
  const book = editor.value;
  try {
    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = 360; canvas.height = 480;
    const scale = Math.max(360 / image.width, 480 / image.height);
    const w = image.width * scale, h = image.height * scale;
    canvas.getContext('2d')!.drawImage(image, (360-w)/2, (480-h)/2, w, h);
    image.close();
    book.coverImageUrl = canvas.toDataURL('image/jpeg', 0.87);
  } catch { message.error('无法读取封面图片'); }
};
const exportBook = async (b: Book, parse = false) => {
  try {
    const text = await bookText(b.pid, b.detailPageUrl);
    if (!parse) return download(b.bookname + '.txt', text);
    await fileDragChange([new File([text], b.bookname + '.txt')]);
    const item = importBooks.value[0];
    if (item) Object.assign(item, { bookname: b.bookname, author: b.author, duplicate: 'copy' });
  } catch { message.error('无法读取书籍正文'); }
};
const toggleSelection = (book: Book) => {
  if (!managing.value) return openDetail(book);
  selected.value = selected.value.includes(book.id) ? selected.value.filter(id => id !== book.id) : [...selected.value, book.id];
};
const move = async () => {
  await bookshelf.moveToGroup(selected.value, destination.value);
  managing.value = false;
};
watch([sort, layout, managing, activeGroup, keyword], () => {
  localStorage.setItem('shelf-sort', sort.value);
  localStorage.setItem('shelf-layout', layout.value);
  selected.value = [];
}, { flush: 'sync' });

const ungroupedCount = computed(() => bookshelf.books.filter(b => !b.groupId).length);
const groupBookCount = (id: string) => bookshelf.books.filter(b => b.groupId === id).length;

const { currentPage, total, totalPage, pages } = useDefaultPagination<Book>({
  source: groupBooks,
  pageSize: 24,
  keyword,
  filter: (book, kw) => book.searchIndex.toLowerCase().includes(kw)
});

const selectGroup = (key: GroupKey) => {
  activeGroup.value = key;
  currentPage.value = 1;
};

/** 正被拖拽书籍悬停的分组标签 */
const dragOverGroup = ref<GroupKey | null>(null);

const emptyText = computed(() => {
  if (keyword.value) return '没有匹配的书籍';
  if (activeGroup.value === 'none') return '「未分组」下暂无书籍';
  if (activeGroup.value !== 'all') return '该分组暂无书籍';
  return '书架还是空的';
});

/* 以“示例”作为主文案，避免多条内置规则在列表中难以区分 */
const ruleOptions = (type: TxtParserType) =>
  rules.value
    .filter(r => r.type === type)
    .map(r => ({ label: r.example || r.name, value: r.id, description: r.name }));

/* 新增解析规则 */
const ruleDialogVisible = ref(false);
const onRuleSaved = (rule: TxtParseRule) => {
  if (rule.type === TxtParserType.CHAPTER_LIST) modelRule.chapterList = rule.id;
  else if (rule.type === TxtParserType.BOOK_NAME) modelRule.bookname = rule.id;
  else if (rule.type === TxtParserType.AUTHOR) modelRule.author = rule.id;
  else if (rule.type === TxtParserType.INTRO) modelRule.intro = rule.id;
  reparse();
};

/* ============ 卡片统计展示 ============ */
const readTitle = (book: Book) =>
  book.readIndex < 0 ? '尚未阅读' : book.readChapterTitle || book.latestChapterTitle || '暂无章节';

const progressOf = (book: Book) => {
  if (book.readPercent != null) return book.readPercent;
  if (!book.chapterCount || book.readIndex < 0) return 0;
  return Math.min(100, Math.round(((book.readIndex + 1) / book.chapterCount) * 100));
};

const formatWords = (count: number) => {
  if (!count) return '字数未知';
  return count >= 10000 ? `${(count / 10000).toFixed(1)} 万字` : `${count} 字`;
};

/* ============ 拖拽：排序 / 建分组 ============ */
type DragMode = 'merge' | 'before' | 'after';
const dragState = reactive<{ book: Book | null; targetId: string; mode: DragMode }>({
  book: null,
  targetId: '',
  mode: 'merge'
});

const resetDrag = () => {
  dragState.book = null;
  dragState.targetId = '';
  dragState.mode = 'merge';
};

const onCardDragStart = (book: Book, e: DragEvent) => {
  dragOver.value = false;
  dragState.book = book;
  dragState.targetId = '';
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', book.id);
  }
};

const onCardDragEnd = () => {
  resetDrag();
  dragOverGroup.value = null;
};

/** 依据指针在卡片上的位置判定：中央区域=合并为分组，左侧=插入到前面，右侧=插入到后面 */
const onCardDragOver = (book: Book, e: DragEvent) => {
  const dragged = dragState.book;
  if (!dragged || dragged.id === book.id) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;
  const inCenter = x >= 0.3 && x <= 0.7 && y >= 0.3 && y <= 0.7;
  dragState.targetId = book.id;
  dragState.mode = inCenter ? 'merge' : x < 0.5 ? 'before' : 'after';
};

/** 拖到网格空白处时清除卡片指示 */
const onGridDragOver = (e: DragEvent) => {
  if (!dragState.book) return;
  if (e.target === e.currentTarget) dragState.targetId = '';
};

const onCardDrop = async (book: Book, e: DragEvent) => {
  const dragged = dragState.book;
  const mode = dragState.mode;
  const valid = !!dragged && dragged.id !== book.id && dragState.targetId === book.id;
  resetDrag();
  if (!valid || !dragged) return;
  e.preventDefault();
  e.stopPropagation();
  if (mode === 'merge') openMergeGroup(dragged, book);
  else await reorderBook(dragged, book, mode);
};

/** 在目标书目前 / 之后插入，仅改动被拖拽书目的排序序号 */
const reorderBook = async (dragged: Book, target: Book, mode: 'before' | 'after') => {
  if (sort.value !== 'manual') return message.warning('请先切换到手动排序');
  if (keyword.value.trim()) {
    message.warning('搜索状态下不支持拖拽排序，请先清空搜索关键词');
    return;
  }
  const rest = bookshelf.books.filter(b => b.id !== dragged.id);
  const ti = rest.findIndex(b => b.id === target.id);
  if (ti < 0) return;
  let sortIndex: number;
  if (mode === 'before') {
    const prev = rest[ti - 1];
    sortIndex = prev ? (prev.sortIndex + target.sortIndex) / 2 : target.sortIndex + 1000;
  } else {
    const next = rest[ti + 1];
    sortIndex = next ? (target.sortIndex + next.sortIndex) / 2 : target.sortIndex - 1000;
  }
  await bookshelf.setSortIndex(dragged.id, sortIndex);
};

/* ============ 拖拽书籍到分组标签：切换分组 ============ */
const onGroupDragOver = (key: GroupKey, e: DragEvent) => {
  if (!dragState.book) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  dragOverGroup.value = key;
};

const onGroupDragLeave = (key: GroupKey, e: DragEvent) => {
  const el = e.currentTarget as HTMLElement;
  if (e.relatedTarget && el.contains(e.relatedTarget as Node)) return;
  if (dragOverGroup.value === key) dragOverGroup.value = null;
};

/** 拖到「未分组」= 移出分组；拖到某个分组标签 = 移入该分组 */
const onGroupDrop = async (key: GroupKey, e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
  const book = dragState.book;
  dragOverGroup.value = null;
  resetDrag();
  if (!book) return;
  const groupId = key === 'all' || key === 'none' ? '' : key;
  if ((book.groupId || '') === groupId) return;
  await bookshelf.moveToGroup([book.id], groupId);
  message.success(groupId ? '已移入该分组' : '已移出分组');
};

/* ============ 分组的创建 / 重命名 / 删除 ============ */
const groupDialogVisible = ref(false);
const groupDialogMode = ref<'create' | 'rename' | 'merge'>('create');
const groupNameInput = ref('');
const renameTarget = ref<BookGroup | null>(null);
const mergeBooks = ref<Book[] | null>(null);

const groupDialogTitle = computed(() => {
  if (groupDialogMode.value === 'rename') return '重命名分组';
  if (groupDialogMode.value === 'merge') return '合并为新分组';
  return '新建分组';
});

const nameExists = (name: string, excludeId = '') =>
  groups.value.some(g => g.name === name && g.id !== excludeId);

const resetGroupDialog = () => {
  renameTarget.value = null;
  mergeBooks.value = null;
  groupNameInput.value = '';
};

const openCreateGroup = () => {
  resetGroupDialog();
  groupDialogMode.value = 'create';
  groupDialogVisible.value = true;
};

const openRenameGroup = (group: BookGroup) => {
  resetGroupDialog();
  groupDialogMode.value = 'rename';
  renameTarget.value = group;
  groupNameInput.value = group.name;
  groupDialogVisible.value = true;
};

const openMergeGroup = (a: Book, b: Book) => {
  resetGroupDialog();
  groupDialogMode.value = 'merge';
  mergeBooks.value = [a, b];
  groupNameInput.value = '新建分组';
  groupDialogVisible.value = true;
};

const closeGroupDialog = () => {
  groupDialogVisible.value = false;
  resetGroupDialog();
};

const confirmGroup = async () => {
  const name = groupNameInput.value.trim();
  if (!name) {
    message.warning('请输入分组名称');
    return;
  }
  if (groupDialogMode.value === 'rename' && renameTarget.value) {
    if (nameExists(name, renameTarget.value.id)) {
      message.warning('已存在同名分组');
      return;
    }
    await bookGroupStore.rename(renameTarget.value.id, name);
    message.success('分组已重命名');
  } else {
    if (nameExists(name)) {
      message.warning('已存在同名分组');
      return;
    }
    const group = await bookGroupStore.create(name);
    if (!group) {
      message.error('分组创建失败');
      return;
    }
    if (groupDialogMode.value === 'merge' && mergeBooks.value) {
      await bookshelf.moveToGroup(mergeBooks.value.map(b => b.id), group.id);
      message.success(`已创建分组「${name}」并移入 2 本书`);
    } else {
      message.success(`已创建分组「${name}」`);
    }
  }
  closeGroupDialog();
};

const deleteGroupTarget = ref<BookGroup | null>(null);
const askDeleteGroup = (group: BookGroup) => (deleteGroupTarget.value = group);
const confirmDeleteGroup = async () => {
  const group = deleteGroupTarget.value;
  deleteGroupTarget.value = null;
  if (!group) return;
  const ids = bookshelf.books.filter(b => b.groupId === group.id).map(b => b.id);
  await bookshelf.moveToGroup(ids, '');
  await bookGroupStore.remove(group.id);
  if (activeGroup.value === group.id) activeGroup.value = 'none';
  message.success('分组已删除，组内书籍已移至未分组');
};

/* ============ 拖拽导入 TXT ============ */
const dragOver = ref(false);
/** 仅当拖入的是外部文件时才显示导入遮罩，避免拖拽书卡时误触发 */
const isFileDrag = (e: DragEvent) => !!e.dataTransfer && e.dataTransfer.types.includes('Files');

const onDragOver = (e: DragEvent) => {
  if (dragState.book || !isFileDrag(e)) return;
  e.preventDefault();
  dragOver.value = true;
};
const onDragLeave = (e: DragEvent) => {
  const self = e.currentTarget as HTMLElement | null;
  if (self && e.relatedTarget && self.contains(e.relatedTarget as Node)) return;
  dragOver.value = false;
};
const onDrop = async (e: DragEvent) => {
  if (!isFileDrag(e)) return;
  e.preventDefault();
  dragOver.value = false;
  if (isLoading.value || importVisible.value) return;
  const files = Array.from(e.dataTransfer?.files || []);
  if (files.length > 0) await fileDragChange(files);
};

const openDetail = (book: Book) => {
  router.push({ path: PagePath.DETAIL, query: { pid: book.pid, detailUrl: book.detailPageUrl } });
};

const deleting = ref<Book[]>([]);
const askDelete = (book: Book) => deleting.value = [book];
const moving = ref(false);
const confirmDelete = async () => {
  if (moving.value || !deleting.value.length) return;
  moving.value = true;
  try {
    const changed = await moveToTrash(deleting.value.map(b => b.id));
    for (const book of changed) bookshelf.cache(book);
    managing.value = false;
    deleting.value = [];
    message.success('已将 ' + changed.length + ' 本书移入回收站');
  } catch { message.error('移入回收站失败，未删除任何书籍'); }
  finally { moving.value = false; }
};

const statusText = (book: ImportBook) => {
  if (book.status.type === 'fulfilled') return '已导入';
  if (book.status.type === 'rejected') return book.status.msg || '解析失败';
  return `${book.chapterLength} 章`;
};

const search = ref<InstanceType<typeof SearchInput>>();
useShortcutKey({
  'ctrl+o': () => openBookFile(),
  'ctrl+f': () => search.value?.focus()
}, ['ctrl+o', 'ctrl+f']);

const previewMatches = computed(() => preview.value.map((c,i)=>({label:c.title,value:i}))
  .filter(c => c.label.includes(query.value.trim())).slice(0,60));
watch(query, () => { chapter.value = previewMatches.value[0]?.value ?? -1; });
const goRead = (book: Book) => router.push({ path: PagePath.READ, query: { pid: book.pid, detailUrl: book.detailPageUrl } });
</script>

<template>
  <div class="bookshelf-view" @dragover="onDragOver" @dragleave="onDragLeave" @drop="onDrop">
    <div class="rc-page-header">
      <div>
        <span class="rc-page-title">书架</span>
        <span class="rc-page-subtitle">共 {{ total }} 本</span>
      </div>
      <div class="rc-page-header-actions">
        <SearchInput ref="search" v-model="keyword" placeholder="搜索书名 / 作者　 Ctrl+F" width="240px" />
        <RcButton icon="folder" :disabled="isLoading" @click="scan()">{{ folder ? '增量扫描' : '关联文件夹' }}</RcButton>
        <RcButton type="primary" :disabled="isLoading" icon="plus" @click="openBookFile">导入书籍</RcButton>
      </div>
    </div>

    <div v-if="folder" class="group-bar rc-empty-tip">
      <span class="rc-ellipsis" style="flex:1" :title="folder">本地文件夹　{{ folder }}</span>
      <button :disabled="isLoading" @click="scan(true)">更换</button>
      <button :disabled="isLoading" @click="unlink">解除关联</button>
    </div>
    <p v-if="isLoading && !importVisible" class="group-bar">正在扫描并解析书籍…</p>
    <button v-if="recent && !keyword && activeGroup === 'all' && !managing" class="resume" @click="goRead(recent)">
      <img :src="bookCover(recent)" alt="" />
      <span><small>上次读到　{{ progressOf(recent) }}%</small>
        <strong class="rc-ellipsis">{{ recent.bookname }}</strong>
        <span class="rc-ellipsis">{{ readTitle(recent) }}</span>
      </span>
      <b>继续阅读　→</b>
    </button>
    <div class="group-bar" v-if="bookshelf.books.length || trash.length">
      <RcSelect class="compact-select" v-model="sort" aria-label="书架排序"
        :options="[{value:'manual', label:'手动排序'}, {value:'read', label:'最近阅读'}, {value:'added', label:'最近导入'}, {value:'name', label:'书名'}, {value:'length', label:'字数'}]"  />
      <RcSelect class="compact-select" v-model="layout" aria-label="布局"
        :options="[{value:'grid', label:'封面'}, {value:'list', label:'列表'}, {value:'compact', label:'紧凑'}]"  />
      <RcButton @click="managing = !managing">{{ managing ? '退出管理' : '批量管理' }}</RcButton>
      <RcButton style="margin-left:auto" icon="trash" @click="trashVisible = true">回收站 {{ trash.length }}</RcButton>
    </div>
    <div class="group-bar" v-if="managing">
      <RcButton @click="selected = [...new Set([...selected, ...pages.map(b => b.id)])]">全选本页</RcButton>
      <RcButton :disabled="!selected.length" @click="selected = []">取消全选</RcButton>
      <span>已选 {{ selected.length }} 本</span>
      <RcSelect class="compact-select" v-model="destination" :options="groupOptions" />
      <RcButton :disabled="!selected.length" @click="move">移入分组</RcButton>
      <RcButton type="danger" icon="trash" :disabled="!selected.length" @click="deleting = bookshelf.books.filter(b => selected.includes(b.id))">批量删除</RcButton>
    </div>
    <!-- 分组标签栏 -->
    <div class="group-bar">
      <button :class="['group-tab', activeGroup === 'all' ? 'active' : '']" @click="selectGroup('all')">
        <Icon name="list" :size="14" />
        <span>全部</span>
        <span class="group-tab-count">{{ bookshelf.books.length }}</span>
      </button>
      <button
        :class="['group-tab', activeGroup === 'none' ? 'active' : '', dragOverGroup === 'none' ? 'drag-over' : '']"
        title="把书籍拖到这里可移出分组"
        @click="selectGroup('none')"
        @dragover="onGroupDragOver('none', $event)"
        @dragleave="onGroupDragLeave('none', $event)"
        @drop="onGroupDrop('none', $event)"
      >
        <Icon name="book" :size="14" />
        <span>未分组</span>
        <span class="group-tab-count">{{ ungroupedCount }}</span>
      </button>
      <button v-if="bookshelf.books.length" class="group-tab" :class="{active: activeGroup === 'favorite'}" @click="selectGroup('favorite')">★ 收藏</button>
      <div v-for="group in groups" :key="group.id" class="group-tab-wrap">
        <button
          :class="['group-tab', activeGroup === group.id ? 'active' : '', dragOverGroup === group.id ? 'drag-over' : '']"
          title="把书籍拖到这里可移入该分组"
          @click="selectGroup(group.id)"
          @dragover="onGroupDragOver(group.id, $event)"
          @dragleave="onGroupDragLeave(group.id, $event)"
          @drop="onGroupDrop(group.id, $event)"
        >
          <Icon name="folder" :size="14" />
          <span class="rc-ellipsis">{{ group.name }}</span>
          <span class="group-tab-count">{{ groupBookCount(group.id) }}</span>
        </button>
        <span class="group-tab-tools">
          <button class="group-tool" title="重命名" @click.stop="openRenameGroup(group)">
            <Icon name="edit" :size="13" />
          </button>
          <button class="group-tool danger" title="删除分组" @click.stop="askDeleteGroup(group)">
            <Icon name="trash" :size="13" />
          </button>
        </span>
      </div>
      <RcButton class="group-add" size="small" icon="plus" @click="openCreateGroup">新建分组</RcButton>
    </div>

    <div v-if="pages.length > 0" class="book-grid" :class="layout" @dragover="onGridDragOver">
      <div v-for="book in pages" :key="book.id" :class="[
          'book-card', selected.includes(book.id) ? 'chosen' : '',
          dragState.book?.id === book.id ? 'is-dragging' : '',
          dragState.targetId === book.id ? `drop-${dragState.mode}` : ''
        ]" tabindex="0" @keydown.enter.self="toggleSelection(book)" :draggable="!managing" @click="toggleSelection(book)" @contextmenu="menuBook = book" @dragstart="onCardDragStart(book, $event)" @dragend="onCardDragEnd" @dragover="onCardDragOver(book, $event)" @drop="onCardDrop(book, $event)">
        <div class="book-cover">
          <input type="checkbox" class="check" :aria-label="'选择《' + book.bookname + '》'" :checked="selected.includes(book.id)"
            @click.stop @change="managing = true; toggleSelection(book)" />
          <img :src="bookCover(book)" :alt="book.bookname" draggable="false" />
          <span v-if="dragState.targetId === book.id && dragState.mode === 'merge'" class="merge-hint">
            <Icon name="folder" :size="16" />
            合并为分组
          </span>
        </div>
        <span v-if="dragState.targetId === book.id && dragState.mode !== 'merge'" :class="['drop-line', dragState.mode]" />
        <div class="book-info">
          <p class="book-name rc-ellipsis" :title="book.bookname">{{ book.favorite ? '★ ' : '' }}{{ book.bookname }}</p>
          <p class="book-author rc-ellipsis">{{ book.author || '未知作者' }}</p>
          <p class="book-meta rc-ellipsis" :title="readTitle(book)">
            <em class="meta-tag last">上次</em>{{ readTitle(book) }}
          </p>
          <p class="book-meta rc-ellipsis" :title="book.latestChapterTitle || '暂无章节'">
            <em class="meta-tag latest">最终</em>{{ book.latestChapterTitle || '暂无章节' }}
          </p>
          <div class="book-progress" :title="`已读 ${progressOf(book)}%`">
            <span class="book-progress-bar"><i :style="{ width: `${progressOf(book)}%` }" /></span>
            <span class="book-progress-text">{{ progressOf(book) }}%</span>
          </div>
          <p class="book-stat">
            <span>{{ book.chapterCount }} 章</span>
            <span class="book-stat-dot">·</span>
            <span>{{ formatWords(book.wordCount) }}</span>
          </p>
          <div class="book-actions" v-if="!managing">
            <button class="book-action start" @click.stop="goRead(book)">
              <Icon name="book-open" :size="14" />{{ book.readIndex < 0 ? '开始阅读' : '继续阅读' }}
            </button>
            <button class="book-action" title="编辑书籍与封面" @click.stop="editBook(book)"><Icon name="edit" :size="14" /></button>
            <button class="book-action danger" title="移出书架" @click.stop="askDelete(book)">
              <Icon name="trash" :size="14" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="keyword" class="rc-empty">
      <Icon name="search" :size="32" />
      <p>当前分组没有匹配的书籍</p>
      <RcButton @click="keyword = ''">清空搜索</RcButton>
    </div>
    <div v-else-if="activeGroup === 'favorite'" class="rc-empty">右键点击书籍，选择「收藏」即可加入这里。</div>
    <div v-else class="rc-empty welcome">
      <div class="books" aria-hidden="true"><i /><i /><i /></div>
      <h2>{{ activeGroup === 'all' ? '从第一本书开始' : emptyText }}</h2>
      <p>把 TXT 或 EPUB 文件拖到这里，或从电脑中选择多本书</p>
      <RcButton type="primary" icon="plus" @click="openBookFile">选择本地文件　Ctrl+O</RcButton>
      <small>书籍与阅读进度保存在本机</small>
    </div>

    <div class="pagination-wrap">
      <Pagination v-model="currentPage" :total-page="totalPage" @change="() => {}" />
    </div>

    <Transition name="rc-fade">
      <div v-if="dragOver" class="drag-mask">
        <Icon name="folder" :size="52" />
        <p>松开鼠标导入 TXT 或 EPUB 书籍</p>
      </div>
    </Transition>

    <!-- 分组新建 / 重命名 -->
    <Dialog v-model="groupDialogVisible" :title="groupDialogTitle" width="380px" :confirm-text="groupDialogMode === 'rename' ? '保存' : '创建'" @close="resetGroupDialog" @confirm="confirmGroup">
      <input v-model="groupNameInput" class="rc-input group-name-input" placeholder="请输入分组名称" @keyup.enter="confirmGroup" />
      <p class="group-name-tip">创建分组后，可把书籍拖到标签栏查看，也可拖拽一本书到另一本书上快速建组。</p>
    </Dialog>

    <!-- 删除分组确认 -->
    <Dialog :model-value="!!deleteGroupTarget" title="删除分组" width="380px" confirm-text="删除" @update:model-value="deleteGroupTarget = null" @confirm="confirmDeleteGroup">
      确定要删除分组「{{ deleteGroupTarget?.name }}」吗？组内书籍不会被删除，将移回「未分组」。
    </Dialog>

    <Dialog :model-value="!!corrected" title="校正版已保存" confirm-text="打开校正版" cancel-text="留在书架"
      @update:model-value="corrected = undefined" @confirm="corrected && goRead(corrected); corrected = undefined">
      《{{ corrected?.bookname }}》已加入书架。原书和原有记录保持不变。
    </Dialog>
    <!-- 导入对话框 -->
    <Dialog v-model="importVisible" title="导入本地书籍" width="680px" @close="closeDialog">
      <div class="import-panel" :inert="isLoading">
        <div v-if="hasTxt" class="import-rules">
          <div class="rc-field-row" v-if="importBooks.length > 1">
            <span class="rc-label">当前调整</span>
            <RcSelect :model-value="currentIndex" :options="importBooks.map((b,i)=>({value:i,label:b.filename,disabled:b.encoding==='EPUB'||!b.parser||b.status.type==='fulfilled'}))" @change="select"/>
            <RcButton size="small" @click="reparse(true)">应用到全部 TXT</RcButton>
          </div>
          <div class="rc-field-row">
            <span class="rc-label">章节规则</span>
            <RcSelect v-model="modelRule.chapterList" :options="ruleOptions(TxtParserType.CHAPTER_LIST)" @change="reparse()" />
            <span class="rc-label">文本编码</span>
            <RcSelect v-model="modelEncoding" :options="ENCODING_OPTIONS" @change="reparse()" />
          </div>
          <div class="rc-field-row">
            <span class="rc-label">书名规则</span>
            <RcSelect v-model="modelRule.bookname" :options="ruleOptions(TxtParserType.BOOK_NAME)" @change="reparse()" />
            <span class="rc-label">作者规则</span>
            <RcSelect v-model="modelRule.author" :options="ruleOptions(TxtParserType.AUTHOR)" @change="reparse()" />
          </div>
        </div>

        <p v-if="hasTxt" class="rc-empty-tip">TXT 未识别到标题时将按行数分章。若书名或章节乱码，请切换文本编码。</p>
        <p v-if="importBooks.some(b => b.encoding === 'EPUB')" class="rc-empty-tip">EPUB 按书内顺序提取文字章节与封面，不使用 TXT 解析规则。</p>
        <ul class="import-list rc-scrollbar">
          <li v-for="(book, index) in importBooks" :key="book.id" class="import-item" :class="{ selectedImport: index === currentIndex && hasTxt }">
            <div class="import-item-head">
              <span class="import-item-file rc-ellipsis" :title="book.source?.path || book.filename">{{ book.filename }}</span>
              <span :class="['import-item-status', book.status.type]">{{ !book.trashed && book.source && book.assessment?.label === '新书' && book.status.type === 'pending' ? '新书 · ' : '' }}{{ statusText(book) }}</span>
              <RcButton v-if="book.parser && book.encoding !== 'EPUB' && book.status.type !== 'fulfilled'" size="small"
                @click="previewBook(index)">预览正文</RcButton>
              <button class="import-item-remove" title="移除" @click="removeImportBook(index)">
                <Icon name="close" :size="14" />
              </button>
            </div>
            <p v-if="book.chapterTitleList.length" class="rc-empty-tip rc-ellipsis" :title="book.chapterTitleList.join(' · ')">{{ book.encoding }}　{{ book.chapterTitleList.join(' · ') }}</p>
            <div v-if="book.trashed" class="rc-field-row">
              <span>《{{ book.trashed.bookname }}》在回收站，{{ book.source?.changed ? '还原后可核对文件变化' : '还原可保留进度和笔记' }}</span>
              <RcButton size="small" @click="restoreScanned(book,index)">还原原书</RcButton>
            </div>
            <label v-else-if="!book.original && duplicates(book.bookname).length && book.status.type !== 'fulfilled'" class="rc-field-row">
              {{ book.assessment?.label || '书架已有同名书' }}
              <RcSelect v-model="book.duplicate" placeholder="请选择处理方式"
                :options="[{value:'copy', label:'另存副本'}, {value:'append', label:'仅追加新章节', description:'须包含完整旧正文，且只有一本同名书', disabled: !book.assessment?.append || duplicates(book.bookname).length !== 1}]"  />
            </label>
            <div v-if="book.parser && !book.trashed" class="import-item-fields">
              <input v-model="book.bookname" @input="book.editedName = true; book.duplicate = undefined; book.assessment = undefined" @change="inspectUpdate(book)" class="rc-input" placeholder="书名" />
              <input v-model="book.author" @input="book.editedAuthor = true" class="rc-input" placeholder="作者" />
            </div>
            <div v-if="book.correction" class="migration">
              <strong>保留原书 · 另存校正版</strong>
              <p>续读位置　{{ book.correction.status }}</p>
              <p>复制 {{ book.correction.copied }} 条书签片段及笔记</p>
              <details v-if="book.correction.skipped.length">
                <summary>仅留在原书的 {{ book.correction.skipped.length }} 条记录</summary>
                <p v-for="(reason,i) in book.correction.skipped" :key="i">{{ reason }}</p>
              </details>
            </div>
          </li>
        </ul>
        <section v-if="preview.length" class="excerpt">
          <div class="rc-field-row">
            <input v-model="query" class="rc-input" aria-label="查找章节" placeholder="搜索章名，如 030 或 排行榜" />
            <RcSelect v-model="chapter" aria-label="预览章节" :options="previewMatches" placeholder="无匹配章节" />
            <RcButton size="small" @click="preview = []">收起</RcButton>
          </div>
          <small v-if="previewMatches.length === 60">显示前 60 个匹配章节，输入更完整的章名可缩小范围。</small>
          <article :key="chapter" class="rc-scrollbar" v-if="preview[chapter]">
            <strong>{{ preview[chapter].title }}</strong>
            <p v-for="(line,i) in preview[chapter].contents" :key="i">{{ line }}</p>
          </article>
        </section>
      </div>

      <template #footer>
        <RcButton v-if="hasTxt" class="import-add-rule" :disabled="isLoading" icon="plus" @click="ruleDialogVisible = true">新增解析规则</RcButton>
        <RcButton :disabled="isLoading" @click="closeDialog">取消</RcButton>
        <RcButton type="primary" :disabled="isLoading || importBooks.length === 0" :title="current?.original ? '保留原书及所有记录' : '导入所列书籍'" @click="importAll">
          {{ isLoading ? '处理中…' : current?.original ? '保存校正版' : '导入' }}
        </RcButton>
      </template>
    </Dialog>

    <!-- 新增解析规则 -->
    <ParseRuleDialog v-model="ruleDialogVisible" @saved="onRuleSaved" />

    <Menu trigger=".book-card" :disabled="managing">
      <template v-if="menuBook">
        <MenuItem label="直接阅读" @click="goRead(menuBook)" />
        <MenuItem label="编辑信息、分组与封面" @click="editBook(menuBook)" />
        <MenuItem :label="menuBook.favorite ? '取消收藏' : '收藏'" @click="bookshelf.updateFields(menuBook.id, { favorite: !menuBook.favorite })" />
        <MenuItem label="导出 TXT" @click="exportBook(menuBook)" />
        <MenuItem label="从原始 TXT 校正" @click="correct(menuBook)" />
        <MenuItem label="用现有正文重新解析副本" @click="exportBook(menuBook, true)" />
        <MenuItem label="移入回收站" @click="askDelete(menuBook)" />
      </template>
    </Menu>
    <Dialog :model-value="!!editor" title="编辑书籍" confirm-text="保存" @update:model-value="editor = undefined" @confirm="saveBook">
      <div v-if="editor" class="edit-book">
        <img :src="bookCover(editor)" width="90" alt="" />
        <input type="file" accept="image/png,image/jpeg,image/webp" @change="cover" />
        <RcButton @click="editor.coverImageUrl = ''">使用自动封面</RcButton>
        <input v-model="editor.bookname" class="rc-input" placeholder="书名" />
        <input v-model="editor.author" class="rc-input" placeholder="作者" />
        <RcSelect v-model="editor.groupId" :options="groupOptions" />
      </div>
    </Dialog>
    <Dialog v-model="trashVisible" title="回收站" width="520px" :show-footer="false">
      <p v-if="!trash.length">回收站为空</p>
      <div v-else class="trash-tools">
        <span>共 {{ trash.length }} 本</span>
        <RcButton type="danger" :disabled="purging" @click="erase = [...trash]">清空回收站</RcButton>
      </div>
      <div v-for="b in trash" :key="b.id" class="rc-field-row trash-row">
        <span class="rc-ellipsis" style="flex:1">{{ b.bookname }}</span>
        <RcButton @click="restore(b)">还原</RcButton><RcButton type="danger" @click="erase = [b]">永久删除</RcButton>
      </div>
    </Dialog>
    <Dialog :model-value="erase.length > 0" title="永久删除" :confirm-text="purging ? '删除中…' : '永久删除'"
      :show-footer="!purging" @update:model-value="!purging && (erase = [])" @confirm="destroy">
      <p v-if="purging">正在清除 {{ erase.length }} 本书…</p>
      <p v-else>将永久删除{{ erase.length === 1 ? '《' + erase[0].bookname + '》' : '回收站中的全部 ' + erase.length + ' 本书' }}及对应的正文、进度、书签与笔记。此操作无法撤销，已有备份不受影响。</p>
    </Dialog>
    <Dialog :model-value="deleting.length > 0" title="移入回收站" confirm-text="移入回收站" @update:model-value="deleting = []" @confirm="confirmDelete">
      确定要移出{{ deleting.length === 1 ? '《' + deleting[0]?.bookname + '》' : '选中的 ' + deleting.length + ' 本书' }}吗？可在回收站还原。
    </Dialog>
  </div>
</template>

<style scoped lang="scss">
.bookshelf-view {
  min-height: 100%;
  padding-bottom: 40px;
}

/* 分组标签栏 */
.group-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 0 32px 20px;
}

.group-tab-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.group-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 220px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--rc-border);
  border-radius: 15px;
  background-color: var(--rc-panel);
  color: var(--rc-text-secondary);
  font-size: 13px;
  transition: all 0.2s ease;

  &:hover {
    border-color: var(--rc-primary);
    color: var(--rc-primary);
  }
  &.active {
    border-color: var(--rc-primary);
    background-color: rgba(39, 145, 123, 0.08);
    color: var(--rc-primary);
  }
  /* 正被拖拽的书籍悬停在该分组标签上 */
  &.drag-over {
    border-style: dashed;
    background-color: rgba(39, 145, 123, 0.16);
    color: var(--rc-primary);
  }
}

.group-tab-count {
  padding: 0 5px;
  border-radius: 8px;
  background-color: var(--rc-panel-2);
  font-size: 11.5px;
  line-height: 16px;
  color: var(--rc-text-secondary);

  .group-tab.active & {
    background-color: rgba(39, 145, 123, 0.16);
    color: var(--rc-primary);
  }
}

.group-tab-tools {
  display: none;
  align-items: center;
  gap: 2px;
  margin-left: 2px;

  .group-tab-wrap:hover & {
    display: inline-flex;
  }
}

.group-tool {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  color: var(--rc-text-secondary);
  transition: all 0.2s ease;

  &:hover {
    background-color: var(--rc-hover);
    color: var(--rc-primary);
  }
  &.danger:hover {
    color: var(--rc-danger);
  }
}

.group-add {
  margin-left: 2px;
}

.group-name-input {
  width: 100%;
}

.group-name-tip {
  margin-top: 10px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--rc-text-secondary);
}

.book-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(158px, 1fr));
  gap: 18px;
  padding: 6px 32px;
}

.book-card {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: 10px;
  cursor: pointer;
  transition: transform 0.2s ease;

  &:hover {
    transform: translateY(-3px);

    .book-cover {
      box-shadow: 0 10px 22px rgba(0, 0, 0, 0.18);
    }
    .book-actions {
      opacity: 1;
    }
  }

  /* 拖拽中的源卡片 */
  &.is-dragging {
    opacity: 0.4;
  }

  /* 拖到卡片中央：合并为分组 */
  &.drop-merge .book-cover {
    outline: 2px solid var(--rc-primary);
    outline-offset: -2px;
  }
}

.book-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border-radius: 8px;
  background-color: var(--rc-panel-2);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  transition: box-shadow 0.2s ease;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

/* 合并为分组提示 */
.merge-hint {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background-color: rgba(39, 145, 123, 0.72);
  color: #fff;
  font-size: 12.5px;
  pointer-events: none;
}

/* 插入排序指示线：位于卡片外侧，避免被封面 overflow 裁剪并提升可见度 */
.drop-line {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 2;
  width: 3px;
  border-radius: 2px;
  background-color: var(--rc-primary);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7), 0 0 10px 2px rgba(39, 145, 123, 0.75);
  pointer-events: none;

  /* 顶部圆点，进一步强化落点位置 */
  &::before {
    content: '';
    position: absolute;
    top: -2px;
    left: -2px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: var(--rc-primary);
    box-shadow: 0 0 6px 1px rgba(39, 145, 123, 0.85);
  }

  &.before {
    left: -9px;
  }
  &.after {
    right: -9px;
  }
}

.book-info {
  padding: 8px 2px 0;
}

.book-name {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
}
.book-author {
  margin-top: 2px;
  font-size: 12px;
  color: var(--rc-text-secondary);
}

.book-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--rc-text-secondary);
}

.meta-tag {
  flex-shrink: 0;
  padding: 0 4px;
  border-radius: 3px;
  font-size: 10.5px;
  font-style: normal;
  line-height: 15px;

  &.last {
    color: var(--rc-primary);
    background-color: rgba(39, 145, 123, 0.12);
  }
  &.latest {
    color: var(--rc-success);
    background-color: rgba(103, 194, 58, 0.14);
  }
}

.book-progress {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}

.book-progress-bar {
  position: relative;
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background-color: var(--rc-panel-2);
  overflow: hidden;

  i {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    border-radius: 2px;
    background-color: var(--rc-primary);
    transition: width 0.3s ease;
  }
}

.book-progress-text {
  flex-shrink: 0;
  width: 42px;
  font-size: 11px;
  color: var(--rc-text-secondary);
  text-align: right;
}

.book-stat {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--rc-text-secondary);
}

.book-stat-dot {
  opacity: 0.6;
}

.book-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
  justify-content: space-between;
  .start { width: auto; gap: 6px; padding: 0 10px; font-size: 12px; }
}

.book-action {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--rc-border);
  border-radius: 6px;
  background-color: var(--rc-panel);
  color: var(--rc-text-secondary);
  transition: all 0.2s ease;

  &:hover {
    color: var(--rc-primary);
    border-color: var(--rc-primary);
  }
  &.danger:hover {
    color: #fff;
    background-color: var(--rc-danger);
    border-color: var(--rc-danger);
  }
}

.pagination-wrap {
  padding: 24px 28px 0;
}

.drag-mask {
  position: fixed;
  inset: 0;
  z-index: 1500;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  border: 3px dashed var(--rc-primary);
  background-color: rgba(39, 145, 123, 0.08);
  color: var(--rc-primary);
  font-size: 15px;
  pointer-events: none;
}

.import-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.import-item.selectedImport { border-color: var(--rc-primary); }
.excerpt, .migration { margin-top:10px; font-size:13px; line-height:1.8; }
.migration strong { color:var(--rc-primary); }
.migration summary { cursor:pointer; }
.excerpt article { margin-top:10px; max-height:24vh; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; padding:12px; background:var(--rc-panel-2); border-radius:8px; user-select:text; }
.excerpt input { min-width:0; flex:1; }
.import-rules {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--rc-border);
}

/* 底部“新增解析规则”按钮靠左，其余按钮靠右 */
.import-add-rule {
  margin-right: auto;
}

.import-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 46vh;
  overflow-y: auto;
  padding-right: 4px;
}

.import-item {
  padding: 10px 12px;
  border: 1px solid var(--rc-border);
  border-radius: 8px;
  background-color: var(--rc-panel-2);
}

.import-item-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.import-item-file {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--rc-text-secondary);
}

.import-item-status {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--rc-text-secondary);

  &.fulfilled {
    color: var(--rc-success);
  }
  &.rejected {
    color: var(--rc-danger);
  }
}

.import-item-remove {
  display: flex;
  align-items: center;
  color: var(--rc-text-secondary);
  transition: color 0.2s ease;

  &:hover {
    color: var(--rc-danger);
  }
}

.import-item-fields {
  display: flex;
  gap: 10px;
  margin-top: 9px;

  .rc-input {
    flex: 1;
    min-width: 0;
  }
}
.welcome {
  margin: 4px 32px;
  padding: clamp(32px, 8vh, 94px) 12px;
  border: 1px dashed color-mix(in srgb, var(--rc-primary) 42%, transparent);
  border-radius: 18px;
  background: radial-gradient(ellipse at top, var(--rc-hover), var(--rc-panel) 76%);
  h2 { font-size: 22px; color: var(--rc-text); }
  .rc-btn { height: 38px; margin-top: 10px; }
}
.books {
  display: flex;
  align-items: end;
  gap: 4px;
  padding: 0 16px;
  margin-bottom: 10px;
  border-bottom: 5px solid #ab8761;
  i { width: 20px; height: 68px; border-radius: 4px 4px 0 0; background: #36796d; border-block: 8px double #eedcb5; }
  i:nth-child(2) { height: 56px; background: #b45e43; }
  i:last-child { height: 63px; background: #d29a44; transform: rotate(-16deg); transform-origin: bottom left; margin-left: 17px; }
}
.resume {
  width: calc(100% - 64px); margin: 0 32px 18px; padding: 16px 22px; display: flex;
  align-items: center; gap: 16px; background: linear-gradient(105deg, var(--rc-hover), var(--rc-panel));
  border: 1px solid var(--rc-border); border-radius: 14px; text-align: left;
  &:hover { border-color: var(--rc-primary); }
  img { width: 54px; border-radius: 4px; box-shadow: var(--rc-shadow); }
  > span { display: grid; gap: 4px; flex: 1; min-width: 0; color: var(--rc-text-secondary); font-size: 13px; }
  strong { color: var(--rc-text); font-size: 17px; }
  b { white-space: nowrap; }
}
.edit-book { display: grid; gap: 12px; }
.trash-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--rc-border);
}
.trash-row { padding: 8px 0; }
.chosen { outline: 2px solid var(--rc-primary); outline-offset: 4px; }
.check { position:absolute; z-index:1; top:6px; right:6px; width:19px; height:19px; margin:0; cursor:pointer; accent-color:var(--rc-primary); }
.book-grid.list, .book-grid.compact {
  grid-template-columns: repeat(auto-fill,minmax(285px,1fr));
  .book-card { flex-direction: row; gap: 14px; padding: 14px; background: var(--rc-panel); align-items: center; }
  .book-cover { width: 90px; flex-shrink: 0; }
  .book-info { min-width: 0; flex: 1; padding: 0; }
}
.book-grid.compact {
  gap: 8px;
  .book-cover { width: 46px; }
  .book-meta, .book-stat, .book-progress { display: none; }
}
</style>
