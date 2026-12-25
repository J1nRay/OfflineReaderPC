<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed } from 'vue';
import { writing, backupError } from '../core/database/schedule';
import { saveBeforeInstall } from '../core/update-save';

const props=defineProps<{settings?:boolean}>();
const auto=ref(localStorage.getItem('update-auto')!=='off');
const intro=ref(false), show=ref(false);
const state=ref({enabled:false, phase:'idle', version:'', notes:'', size:0, received:0, exit:false, error:'', manual:false});
const percent=computed(()=>Math.floor(100*state.value.received/(state.value.size||1)));
const mb=(size:number)=>(size/1048576).toFixed(1);
const dateKey=()=>new Date().toLocaleDateString('sv-SE');
const last=ref(localStorage.getItem('update-last'));
const run=(action:string)=>GLOBAL_IPC.invoke('updates',action);
const labels:Record<string,string>={idle:'检查更新',checking:'正在检查…',latest:'已是最新版本',error:'检查失败',available:'发现新版本',downloading:'正在下载',ready:'下载完成',installing:'正在准备安装…'};
function toggle(enabled:boolean) {
  auto.value=enabled;
  localStorage.setItem('update-auto',enabled?'on':'off');
  intro.value=false;
  window.dispatchEvent(new Event('update-preference'));
}
function sync() {
  auto.value=localStorage.getItem('update-auto')!=='off';
  intro.value=false;
  if (!auto.value && state.value.phase==='available') show.value=false;
}
function receive(_:unknown,s:typeof state.value) {
  state.value=s;
  last.value=localStorage.getItem('update-last');
  if (props.settings) return;
  if (s.phase==='available') show.value=!!s.error || (!s.manual && auto.value && localStorage.getItem('update-skip')!==s.version);
  else if (s.phase==='ready') show.value=!s.exit;
  else if (s.phase==='downloading') show.value=true;
  else show.value=s.phase==='installing';
}
function skip() {
  localStorage.setItem('update-skip',state.value.version);
  void run('skip');
}
async function save() {
  try {
    for (let i=0; writing.value && i<40; i++) await new Promise(resolve=>setTimeout(resolve,200));
    if (writing.value || backupError.value || document.querySelector('dialog[open], .rc-dialog-mask')) throw Error();
    await saveBeforeInstall();
    if (writing.value) throw Error();
    await run('saved');
  } catch { await run('failed'); }
}
onMounted(async()=>{
  GLOBAL_IPC.on('updates:state',receive);
  window.addEventListener('update-preference',sync);
  if (!props.settings) GLOBAL_IPC.on('updates:save',save);
  const s=state.value=await run('state');
  if (props.settings || !s.enabled || !auto.value) return;
  if (!localStorage.getItem('update-informed')) {
    intro.value=true;
    localStorage.setItem('update-informed','1');
  }
  if(last.value!==dateKey()) {
    localStorage.setItem('update-last',dateKey());
    void run('auto');
  }
});
onUnmounted(()=>{
  GLOBAL_IPC.off('updates:state',receive);
  GLOBAL_IPC.off('updates:save',save);
  window.removeEventListener('update-preference',sync);
});
</script>
<template>
  <div v-if="settings || intro || (show && !$route.path.startsWith('/settings'))" class="updates" :class="{popup:!settings, locked:state.phase==='installing'}" aria-live="polite">
    <template v-if="settings">
      <div class="row"><strong>软件更新</strong>
        <label><input type="checkbox" :checked="auto" @change="toggle(!auto)"> 每天首次启动时检查</label>
      </div>
      <p v-if="!state.enabled">此构建未配置发布公钥，请从官方发布页获取新版。</p>
      <p v-else>阅读可离线使用，更新需连接 GitHub。{{last?'上次自动检查 '+last:''}}</p>
    </template>
    <div v-if="intro">
      阅读器每天首次启动时会连接 GitHub 检查更新。书籍和阅读记录保留在本机，下载前会请你确认。
      <div class="actions"><button @click="toggle(false)">关闭自动检查</button><button class="primary" @click="intro=false">知道了</button></div>
    </div>
    <template v-if="state.enabled && (settings || (show && !intro))">
      <div v-if="['latest','error','idle','checking'].includes(state.phase)" class="row">
        <span>{{state.error || (state.phase==='idle'?'可手动检查新版本':labels[state.phase])}}</span>
        <button :disabled="state.phase==='checking'" @click="run('check')">立即检查</button>
      </div>
      <template v-else>
        <strong>{{state.exit?'将在退出时安装':labels[state.phase]}} · v{{state.version}}</strong>　{{mb(state.size)}} MB
        <p v-if="state.error" role="alert">{{state.error}}</p>
        <p v-if="state.phase==='available'" class="notes">{{state.notes}}</p>
        <progress v-if="state.phase==='downloading'" :value="percent" max="100" aria-label="下载进度"/>
        <div class="actions">
          <template v-if="state.phase==='available'">
            <button @click="skip">跳过此版本</button>
            <button v-if="!settings" @click="show=false">稍后</button>
            <button class="primary" @click="run('download')">下载更新</button>
          </template>
          <template v-if="state.phase==='downloading'">
            {{percent}}% <button @click="run('cancel')">取消下载</button>
          </template>
          <template v-if="state.phase==='ready'">
            <button v-if="state.exit" @click="run('later')">取消退出时安装</button>
            <button v-else-if="!settings" @click="show=false">稍后</button>
            <button v-if="!state.exit" @click="run('exit')">退出时安装</button>
            <button class="primary" @click="run('install')">立即重启更新</button>
          </template>
        </div>
      </template>
    </template>
  </div>
</template>
<style scoped>
.updates{background:var(--rc-panel);color:var(--rc-text);border:1px solid var(--rc-border);border-radius:14px;padding:16px 20px;font-size:14px;line-height:1.65;margin-top:12px;overflow-wrap:anywhere}
.popup{position:fixed;bottom:20px;right:20px;z-index:3000;width:min(390px,calc(100vw - 40px));max-height:82vh;overflow:auto;box-sizing:border-box;box-shadow:0 8px 36px #17223426}
.row,.actions{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}
.actions{justify-content:flex-end;margin:12px 0 4px}
p{margin:6px 0;color:var(--rc-text-secondary)}
.notes{white-space:pre-wrap;max-height:130px;overflow:auto}
progress{width:100%;accent-color:var(--rc-primary)}
button{border:1px solid var(--rc-border);padding:6px 10px;border-radius:8px;cursor:pointer;background:transparent;color:inherit}
button:hover{border-color:var(--rc-primary)}
.primary{background:var(--rc-primary);color:white}
</style>
