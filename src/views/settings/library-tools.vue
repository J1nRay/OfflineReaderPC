<script setup lang="ts">
import RcSelect from "../../components/select/index.vue";
import { computed, ref, shallowRef } from 'vue';
import { EventCode } from '../../../events';
import { intervalHours, lastBackup, writing, runBackup, backupError } from '../../core/database/schedule';
const openBackups = () => GLOBAL_IPC.invoke(EventCode.BACKUP_DIR);
import { snapshot, download, mergeLibrary, validate } from '../../core/database/library';
import { useBookGroupStore } from '../../store/book-group';
import { useMessage } from '../../hooks/message';
import { useBookmarkStore } from '../../store/bookmark';
import { useBookshelfStore } from '../../store/bookshelf';
import RcButton from '../../components/button/index.vue';
import Dialog from '../../components/dialog/index.vue';

const emit = defineEmits<{ change: [] }>();
const groupStore = useBookGroupStore();
const file = ref<HTMLInputElement>();
const pending = shallowRef<Awaited<ReturnType<typeof snapshot>>>();
import { beforeInstall } from '../../core/update-save';
const busy = ref(false);
beforeInstall(() => { if (busy.value || pending.value) throw Error('书库操作中'); });
const message = useMessage();
const notes = ref(false), query = ref('');
const shelf = useBookshelfStore(), marks = useBookmarkStore();
const preview = computed(() => {
  const data = pending.value;
  if (!data) return;
  const local = new Map([...shelf._books.values()].map(b => [b.detailPageUrl, b]));
  const skipped = data.books.filter(b => local.has(b.detailPageUrl));
  const notes = new Map<string, number>();
  for (const n of data.notes) notes.set(n.detailUrl, (notes.get(n.detailUrl) || 0) + n.range.length);
  return {
    count: data.books.length - skipped.length,
    skipped: skipped.map(b => b.bookname + (local.get(b.detailPageUrl)?.deletedAt ? '（回收站）' : '') +
      ' · 跳过 ' + (notes.get(b.detailPageUrl) || 0) + ' 条书签及笔记')
  };
});
const entries = computed(() => {
  const names = new Map(shelf.books.map(b => [b.detailPageUrl, b.bookname]));
  return marks.bookmarks.flatMap(b => {
    const name = names.get(b.detailUrl);
    if (!name) return [];
    return b.range.map(r => ({ ...r, name, chapter: b.chapterTitle }));
  }).filter(r => [r.title, r.content, r.name, r.chapter].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()));
});
const exportNotes = () => download('阅读笔记.md', entries.value.map(r =>
  '## ' + r.name + ' · ' + r.chapter + '\n\n> ' + r.title + '\n\n' + (r.content || '')).join('\n\n'));
const task = async (action: () => Promise<void>) => {
  if (busy.value) return;
  busy.value = true;
  try { await action(); }
  catch (e) { message.error(e instanceof Error ? e.message : '操作失败'); }
  finally { busy.value = false; }
};
const backup = () => task(async () => {
  const data = validate(await snapshot());
  download('OfflineReader-' + Date.now() + '.json', JSON.stringify(data));
});
const inspect = () => task(async () => {
  const source = file.value?.files?.[0];
  if (!source) return;
  file.value!.value = '';
  pending.value = validate(JSON.parse(await source.text()));
});
const restore = () => task(async () => {
  if (!pending.value) return;
  const added = await mergeLibrary(pending.value);
  pending.value = undefined;
  for (const book of added.books) shelf.cache(book);
  for (const note of added.notes) marks._bookmarks.set(note.id, note);
  for (const group of added.groups) groupStore._groups.push(group);
  emit('change');
  message.success('合并完成，新增 ' + added.books.length + ' 本书');
});
</script>
<template>
  <div class="library">
    <div class="schedule">
      <strong>自动备份</strong>
      <RcSelect class="compact-select" v-model="intervalHours" :options="[{value:0,label:'关闭'}, {value:1,label:'每小时'}, {value:24,label:'每天'}, {value:168,label:'每周'}]"  />
      <RcButton :disabled="writing" @click="runBackup(true)">{{ writing ? '备份中…' : '立即备份' }}</RcButton>
      <RcButton @click="openBackups">打开备份目录</RcButton>
      <p>运行时定期备份，错过的任务会在下次启动时补做。仅保留最近 7 份。上次备份 {{ lastBackup ? new Date(lastBackup).toLocaleString() : '暂无' }}</p>
      <p v-if="backupError">{{ backupError }}</p>
    </div>
    <RcButton :disabled="busy" @click="backup">备份书库</RcButton>
    <RcButton :disabled="busy" @click="file?.click()">从备份合并</RcButton>
    <RcButton @click="notes = true">书签与笔记</RcButton>
    <input ref="file" type="file" hidden accept=".json" @change="inspect" />
    <p>备份为明文 JSON，包含书籍、正文、进度、分组、书签和回收站。请妥善保管。应用偏好和解析规则留在本机。</p>
  </div>
  <Dialog :model-value="!!pending" title="合并备份" confirm-text="确认合并" @confirm="restore" @update:model-value="pending = undefined">
    <div v-if="preview">
      将新增 {{ preview.count }} 本，跳过 {{ preview.skipped.length }} 本。已有书籍保留本机进度和笔记，请只使用可信备份。
      <div style="max-height: 32vh; overflow: auto">
        <p v-for="(line,i) in preview.skipped" :key="i">{{ line }}</p>
      </div>
    </div>
  </Dialog>
  <Dialog v-model="notes" title="书签与笔记" width="600px" :show-footer="false">
    <div class="rc-field-row"><input class="rc-input" v-model="query" placeholder="书名、章节、原文或笔记" />
    <RcButton :disabled="!entries.length" @click="exportNotes">导出 Markdown（{{ entries.length }}）</RcButton></div>
    <p v-if="!entries.length">暂无匹配的笔记</p>
    <article v-for="r in entries" :key="r.id"><small>{{ r.name }} · {{ r.chapter }}</small><p>{{ r.title }}</p>{{ r.content }}</article>
  </Dialog>
</template>
<style scoped>
.schedule { display:flex; align-items:center; gap:10px; flex-wrap:wrap; width:100%; padding-bottom:14px; border-bottom:1px solid var(--rc-border); }
.schedule p { width:100%; }
.library { display:flex; gap: 10px; flex-wrap:wrap; padding: 12px 0; }
p, small { font-size: 13px; color:var(--rc-text-secondary); line-height:1.8; }
article { border-bottom:1px solid var(--rc-border); padding:14px 0; user-select:text; overflow-wrap:anywhere; }
</style>
