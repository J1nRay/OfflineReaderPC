<script lang="ts" setup>
import { ref, watch, onUnmounted } from 'vue';
import { useDetailStore } from '../../../store/detail';
import type { Hit } from '../hooks/scrolltop';
const emit = defineEmits<{ select: [Hit]; close: [] }>();
const detail = useDetailStore();
const query = ref(''), count = ref(0), status = ref('输入关键词后按回车');
const field = ref<HTMLInputElement>();
const hits = ref<(Hit & { title: string; before: string; text: string; after: string })[]>([]);
let run = 0;
const reset = () => {
  scrollTop = 0;
  run++;
  count.value = 0;
  hits.value = [];
  status.value = '输入关键词后按回车';
};
const search = async () => {
  reset();
  const token = run, book = detail.detailResult, term = query.value.trim();
  if (!term || !book) return;
  const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  try {
    const chapters = book.chapterList;
    for (let i = 0; i < chapters.length; i += 32) {
      status.value = '搜索中　' + (i + 1) + ' / ' + chapters.length;
      const rows = await GLOBAL_DB.store.textContentStore.getChapters(book.pid, chapters.slice(i, i + 32));
      if (run !== token) return;
      for (const row of rows) {
        if (!row) continue;
        const { index, title } = row.chapter;
        [title, ...row.textContent].forEach((line, paragraph) => {
          for (const m of line.matchAll(pattern)) {
            count.value++;
            if (hits.value.length >= 300) continue;
            const offset = m.index!, size = m[0].length;
            hits.value.push({ index, title, paragraph, offset, size, inset: 88,
              before: line.slice(Math.max(0, offset - 20), offset), text: m[0], after: line.slice(offset + size, offset + size + 32) });
          }
        });
      }
    }
    status.value = count.value ? '共 ' + count.value + ' 处' + (count.value > 300 ? '，显示前 300 处，请细化关键词' : '') : '未找到匹配文字';
  } catch { if (run === token) status.value = '搜索失败，请重新尝试'; }
};
const results = ref<HTMLElement>();
let scrollTop = 0;
const props = defineProps<{ visible: boolean }>();
watch(() => props.visible, open => {
  if (!open && results.value) scrollTop = results.value.scrollTop;
});
watch(() => props.visible, open => {
  if (open) {
    field.value?.select();
    if (results.value) results.value.scrollTop = scrollTop;
  }
}, {flush:'post'});
onUnmounted(() => run++);
</script>
<template>
  <aside v-show="visible" @keydown.esc.stop="emit('close')" @keydown.ctrl.f.prevent="field?.select()">
    <header><b>全书搜索</b><button @click="emit('close')">关闭　Esc</button></header>
    <form @submit.prevent="search">
      <input ref="field" v-model="query" class="rc-input" placeholder="关键词或原文片段" @input="reset" />
      <button>搜索</button>
    </form>
    <small>{{ status }}</small>
    <div ref="results" class="results rc-scrollbar">
      <button v-for="(hit,i) in hits" :key="i" @click="emit('select',hit)">
        <small>{{ hit.title }}</small>{{ hit.before }}<mark>{{ hit.text }}</mark>{{ hit.after }}
      </button>
    </div>
  </aside>
</template>
<style scoped>
aside { position: fixed; top: var(--rc-title-bar-height); right: 0; bottom: 0; z-index: 2200; background: var(--rc-panel); width: min(360px,95vw); box-shadow: var(--rc-shadow); display: flex; flex-direction: column; padding: 20px; gap: 15px; }
header,form { display: flex; justify-content: space-between; gap: 8px; }
form input { flex: 1; }
form button { color: white; background: var(--rc-primary); padding: 0 14px; border-radius: 6px; }
small { display: block; color: var(--rc-text-secondary); }
.results { overflow: auto; overflow-anchor: none; scrollbar-gutter: stable; }
.results button { width: 100%; text-align: left; line-height: 1.8; padding: 12px; border-bottom: 1px solid var(--rc-border); overflow-wrap: anywhere; }
.results button:hover { background: var(--rc-hover); }
mark { background: #ffda74; }
</style>
