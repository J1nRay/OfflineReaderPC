<script setup lang="ts">
import { computed, ref } from 'vue';
import RcSelect from '../../components/select/index.vue';
import { buildCombo, shortcutLabel } from '../../hooks/shortcut-key';
import { useSettingsStore } from '../../store/settings';
import { useWindowStore } from '../../store/window';
import { useMessage } from '../../hooks/message';

const props = defineProps<{ label: string; action?: string; presets: string[] }>();
const settings = useSettingsStore();
const win = useWindowStore();
const message = useMessage();
const recording = ref(false);
const busy = ref(false);
const bindings = computed(() => settings.options.shortcuts);
const value = computed(() => props.action ? bindings.value[props.action] : win.hideKey);
const globalCombo = (key: string) => key.replace('Control+', 'ctrl+').toLowerCase();
const occupied = (key: string) => !!key && (
  Object.entries(bindings.value).some(([action, combo]) => action !== props.action && combo === (props.action ? key : globalCombo(key))) ||
  (!!props.action && key === globalCombo(win.hideKey))
);
const choices = computed(() => Array.from(new Set([...props.presets, value.value])).map(key => ({
  value: key, label: shortcutLabel(key), disabled: occupied(key)
})));

const assign = async (key: string) => {
  if (occupied(key)) return message.warning('此快捷键已用于其他操作');
  recording.value = false;
  if (props.action) {
    bindings.value[props.action] = key;
  } else {
    busy.value = true;
    try {
      if (!await win.setHideKey(key)) message.warning('系统中已有程序使用此快捷键');
    } finally {
      busy.value = false;
    }
  }
};

const reserved = new Set(['ArrowUp','ArrowDown','PageUp','PageDown',' ','F6','F7','F11',
  'ctrl+f','alt+ArrowLeft','alt+ArrowRight','alt+F4','ctrl+r','ctrl+shift+r','ctrl+w','ctrl+shift+i']);
const record = (e: KeyboardEvent) => {
  if (!recording.value || e.key === 'Tab') return;
  e.preventDefault();
  if (e.key === 'Escape') {
    recording.value = false;
    return;
  }
  if (e.repeat || e.isComposing || ['Control','Alt','Shift','Meta'].includes(e.key)) return;
  if (!props.action) {
    if (!e.metaKey && !e.shiftKey && /^[a-z]$/i.test(e.key)) {
      void assign('Control+Alt+' + e.key.toUpperCase());
    } else message.warning('请按 A 到 Z 中的一个字母');
    return;
  }
  const combo = buildCombo(e);
  if (e.metaKey || ['F1','F5','F12'].includes(e.key) || reserved.has(combo)) {
    return message.warning('这是保留快捷键，请换一个');
  }
  if (!/^([a-z0-9]|F[1-9]|F1[0-2]|Arrow(Left|Right|Up|Down)|Home|End|PageUp|PageDown| )$/i.test(e.key)) {
    return message.warning('请使用字母、数字、方向键或功能键，可搭配 Ctrl、Alt、Shift');
  }
  void assign(combo);
};
</script>

<template>
  <div class="shortcut-field" :data-action="action || 'hide'">
    <RcSelect v-if="!recording" :aria-label="label" :model-value="value" :options="choices"
      :disabled="busy" @change="assign" />
    <span v-else class="prompt" role="status">{{ action ? '请按下快捷键…' : 'Ctrl + Alt + 字母' }}</span>
    <button type="button" :disabled="busy" :aria-label="(recording ? '取消' : '自定义') + label"
      :aria-pressed="recording" @click="recording = !recording" @blur="recording = false" @keydown.stop="record">
      {{ recording ? '取消' : '自定义' }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.shortcut-field {
  display: grid;
  grid-template-columns: minmax(0, 186px) 60px;
  align-items: center;
  gap: 8px;
  width: 254px;
  min-width: 0;
  .rc-select { min-width: 0; }
  button, .prompt {
    height: 32px;
    border-radius: 8px;
    font-size: 13px;
    background: var(--rc-panel-2);
    color: var(--rc-text);
    border: 1px solid var(--rc-border);
  }
  .prompt, button:hover, button[aria-pressed=true] {
    color: var(--rc-primary);
    background: color-mix(in srgb, var(--rc-primary) 8%, transparent);
    border-color: var(--rc-primary);
  }
  .prompt { display: grid; place-items: center; border-style: dashed; }
}
</style>
