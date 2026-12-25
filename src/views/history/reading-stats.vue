<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue';
import { dayKey, duration, readStats, statsOff, summarize } from '../../core/reading-stats';
import { useBookshelfStore, type Book } from '../../store/bookshelf';
import { useMessage } from '../../hooks/message';
import Dialog from '../../components/dialog/index.vue';

defineEmits<{ read: [book: Book] }>();
const shelf = useBookshelfStore();
const message = useMessage();
const enabled = ref(!localStorage.getItem(statsOff));
const entries = ref(readStats());
const confirming = ref(false);
const modes = ['日','近七天','月','年'] as const;
type Mode = typeof modes[number];
const mode = ref<Mode>('近七天');
function pickDate(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.validity.valid && input.value) cursor.value = input.value;
  else input.value = cursor.value;
}
const today = ref(dayKey(new Date()));
const cursor = ref(today.value);
const timer = setInterval(() => {
  const next = dayKey(new Date());
  if (cursor.value === today.value) cursor.value = next;
  today.value = next;
}, 30000);
onUnmounted(() => clearInterval(timer));
const date = (day: string) => new Date(day + 'T12:00:00');
const offset = (day: string, amount: number) => {
  const d = date(day);
  d.setDate(d.getDate() + amount);
  return dayKey(d);
};
const month = computed(() => cursor.value.slice(0,7));
const year = computed(() => cursor.value.slice(0,4));
const monthStart = computed(() => month.value + '-01');
const monthLength = computed(() => new Date(+year.value, +month.value.slice(5), 0).getDate());
const range = computed(() => {
  switch (mode.value) {
    case '日': return [cursor.value, cursor.value];
    case '近七天': return [offset(cursor.value,-6), cursor.value];
    case '月': return [monthStart.value, month.value + '-' + monthLength.value];
    case '年': return [year.value + '-01-01', year.value + '-12-31'];
  }
});
const caption = computed(() => {
  if (mode.value === '年') return year.value + ' 年';
  if (mode.value === '月') return month.value;
  if (mode.value === '日') return cursor.value;
  return range.value[0].slice(5) + ' 至 ' + range.value[1];
});
const stats = computed(() => summarize(entries.value, range.value[0], range.value[1]));
const ranking = computed(() => {
  const byUrl = new Map([...shelf._books.values()].map(b => [b.detailPageUrl,b]));
  return stats.value.books.map(([id,time]) => ({ id, time, book:byUrl.get(id) }));
});
const cells = computed(() => {
  const annual = mode.value === '年';
  const count = annual ? 12 : mode.value === '近七天' ? 7 : monthLength.value;
  const totals = new Map<string,number>();
  for (const [day, seconds] of stats.value.days) {
    const key = annual ? day.slice(0,7) : day;
    totals.set(key, (totals.get(key) || 0) + seconds);
  }
  const peak = Math.max(1,...totals.values());
  return Array.from({length:count}, (_,i) => {
    const key = annual ? year.value + '-' + String(i+1).padStart(2,'0') : offset(mode.value === '日' ? monthStart.value : range.value[0],i);
    const time = totals.get(key) || 0;
    return {key, time, ratio:time/peak, label:annual ? i+1+'月' : mode.value === '近七天' ? key.slice(5) : i+1};
  });
});
function move(step: number) {
  const d = date(cursor.value);
  if (mode.value === '年') d.setFullYear(d.getFullYear()+step,0,1);
  else if (mode.value === '月') d.setMonth(d.getMonth()+step,1);
  else d.setDate(d.getDate()+step*(mode.value === '日' ? 1 : 7));
  cursor.value = dayKey(d) > today.value ? today.value : dayKey(d);
}
function drill(key: string) {
  const annual = mode.value === '年';
  cursor.value = annual ? key+'-01' : key;
  mode.value = annual ? '月' : '日';
}
function toggle() {
  try {
    if (enabled.value) localStorage.setItem(statsOff,'1');
    else localStorage.removeItem(statsOff);
    enabled.value = !enabled.value;
  } catch { message.error('无法保存统计设置'); }
}
function clear() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('minutes:')) localStorage.removeItem(key);
  entries.value = [];
  confirming.value = false;
}
</script>

<template>
  <section class="stats rc-card">
    <header>
      <strong>阅读统计</strong>
      <div class="tabs">
        <button v-for="m in modes" :key="m" :aria-pressed="mode===m" @click="mode=m">{{ m }}</button>
      </div>
      <button class="switch" role="switch" :aria-checked="enabled" @click="toggle">
        <i />{{ enabled ? '统计已开启' : '统计已关闭' }}
      </button>
    </header>
    <div class="summary">
      <b>{{ duration(stats.total) }}</b>
      <span>{{ stats.days.size }} 个阅读日</span>
      <span v-if="ranking.length || !stats.legacy">{{ ranking.length }} 本书</span>
      <span v-if="stats.days.size > 1">活跃日均 {{ duration(stats.total/stats.days.size) }}</span>
    </div>
    <div class="body">
      <div>
        <nav>
          <button aria-label="上一时段" @click="move(-1)">‹</button>
          <strong>{{ caption }}</strong>
          <button aria-label="下一时段" :disabled="range[1]>=today" @click="move(1)">›</button>
          <button v-if="cursor!==today" @click="cursor=today">今天</button>
        </nav>
        <div v-if="mode==='日'" class="pick">
          <input type="date" aria-label="选择阅读日期" :value="cursor" :max="today" min="1900-01-01"
            @change="pickDate" />
          <p>选择日期查看当天读过的书和阅读时长。</p>
        </div>
        <div v-else class="grid" :class="{year:mode==='年',week:mode==='近七天'}">
          <template v-if="mode==='月'">
            <small v-for="day in '一二三四五六日'" :key="day">{{ day }}</small>
            <span v-for="n in (date(monthStart).getDay()+6)%7" :key="n" />
          </template>
          <button v-for="c in cells" :key="c.key" :disabled="c.key>today" :title="c.key+' · '+duration(c.time)"
            :aria-label="c.key+' '+duration(c.time)" :class="{active:c.time, today:c.key===today}"
            :style="{'--heat': (8+c.ratio*24)+'%'}" @click="drill(c.key)">
            <b>{{ c.label }}</b>
            <i v-if="mode==='近七天'" :style="{height:2+54*c.ratio+'px'}" />
            <small v-if="c.time">{{ duration(c.time) }}</small>
          </button>
        </div>
      </div>
      <div class="ranking">
        <strong>{{ mode==='日' ? '当日书单' : '阅读时长排行' }}</strong>
        <p v-if="!stats.total">这段时间还没有阅读统计。</p>
        <button v-for="r in ranking" :key="r.id" :disabled="!r.book || !!r.book.deletedAt"
          @click="r.book && $emit('read',r.book)" :title="r.book?.bookname">
          <span class="rc-ellipsis">{{ r.book?.bookname || '已删除的书籍' }}{{ r.book?.deletedAt ? '（回收站）' : '' }}</span>
          <small>{{ duration(r.time) }}</small>
          <i :style="{width:100*r.time/stats.total+'%'}" />
        </button>
        <p v-if="stats.legacy">含旧版时长 {{ duration(stats.legacy) }}，当时未记录书名。</p>
      </div>
    </div>
    <footer>
      <span>{{ enabled ? '仅在本机统计前台阅读，手动阅读静置 3 分钟后暂停。' : '已暂停计时，历史统计和正常续读不受影响。' }}</span>
      <button v-if="entries.length" @click="confirming=true">清空统计</button>
    </footer>
    <Dialog v-model="confirming" title="清空全部阅读统计？" confirm-text="确认清空" @confirm="clear">
      将删除所有日期的时长和统计书单，无法撤销。书籍、书签及最近阅读进度会保留。
    </Dialog>
  </section>
</template>

<style scoped>
.stats { margin:0 28px 20px; padding:18px 22px; font-size:13px; }
header,nav,footer,.tabs,.summary,.switch { display:flex; align-items:center; gap:12px; }
header strong { font-size:16px; }
.tabs { background:var(--rc-panel-2); border-radius:9px; padding:3px; gap:2px; }
button { color:inherit; cursor:pointer; }
.tabs button,nav button { padding:5px 12px; border-radius:7px; }
.tabs [aria-pressed=true],nav button:hover,.ranking button:hover { background:var(--rc-panel); color:var(--rc-primary); }
.tabs [aria-pressed=true] { box-shadow:0 1px 4px #0001; font-weight:600; }
.switch { margin-left:auto; gap:7px; }
.switch i { width:30px; padding:3px; border-radius:14px; background:#888; }
.switch i::before { content:''; display:block; border-radius:50%; width:12px; height:12px; background:white; }
.switch[aria-checked=true] i { background:var(--rc-primary); }
.switch[aria-checked=true] i::before { margin-left:auto; }
.summary { margin:16px 0; gap:20px; flex-wrap:wrap; }
.summary b { font-size:23px; color:var(--rc-primary); }
.body { display:grid; grid-template-columns:minmax(0, 1.6fr) minmax(190px,1fr); gap:22px; }
nav { gap:5px; margin-bottom:10px; }
nav button { background:var(--rc-panel-2); padding:3px 10px; }
nav button[aria-label] { font-size:19px; line-height:20px; }
.grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:4px; text-align:center; }
.year { grid-template-columns:repeat(4,1fr); }
.grid button { background:var(--rc-panel-2); min-height:42px; padding:5px 1px; border-radius:7px; font-size:12px; }
.grid .active { background:color-mix(in srgb,var(--rc-primary) var(--heat),var(--rc-panel)); }
.grid button:enabled:hover,.grid .today { box-shadow:inset 0 0 0 1px var(--rc-primary); }
.grid small { display:block; font-size:11px; }
.grid button:disabled,nav button:disabled { opacity:.38; cursor:default; }
.week button { display:flex; align-items:center; justify-content:flex-start; flex-direction:column-reverse; gap:7px; min-height:108px; }
.week i { width:45%; background:var(--rc-primary); border-radius:4px; }
.ranking { max-height:235px; overflow:auto; padding-left:18px; border-left:1px solid var(--rc-border); }
.ranking button { display:flex; align-items:center; gap:10px; justify-content:space-between; width:100%; position:relative; padding:12px 0; }
.ranking i { position:absolute; bottom:2px; height:3px; background:var(--rc-primary); border-radius:4px; }
.ranking small { flex:none; }
.ranking button:disabled { cursor:default; color:var(--rc-text-secondary); }
footer,p { color:var(--rc-text-secondary); font-size:12px; margin-top:14px; line-height:1.6; }
footer { justify-content:space-between; }
footer button:hover { color:var(--rc-primary); }
.pick input { font:inherit; color:inherit; background:var(--rc-panel-2); padding:8px; border-radius:6px; border:1px solid var(--rc-border); }
@media(max-width:780px){.body{grid-template-columns:1fr}.ranking{padding:0;border:0;max-height:145px}header{flex-wrap:wrap}}
</style>
