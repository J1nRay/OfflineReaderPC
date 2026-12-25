<script lang="ts" setup generic="T extends string | number">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import Icon from '../icon/index.vue';

type Option = {
  label: string;
  value: T;
  /** 副标题（如规则示例） */
  description?: string;
  disabled?: boolean;
};

const props = withDefaults(defineProps<{
  modelValue?: T;
  ariaLabel?: string;
  options: Option[];
  placeholder?: string;
  disabled?: boolean;
}>(), {
  placeholder: '请选择',
  disabled: false
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: T): void;
  (e: 'change', value: T): void;
}>();

const triggerEl = ref<HTMLElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const isOpen = ref(false);
const panelStyle = ref<Record<string, string>>({});

const current = computed(() => props.options.find(o => o.value === props.modelValue));

/** 面板采用 fixed 定位，避免被对话框的滚动容器裁剪 */
const updatePosition = () => {
  const el = triggerEl.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const width = Math.min(window.innerWidth - 24, Math.max(rect.width, 168));
  const gap = 6;
  const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
  const spaceAbove = rect.top - gap - 12;
  const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
  panelStyle.value = {
    left: `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`,
    width: `${width}px`,
    maxHeight: `${Math.min(280, openUp ? spaceAbove : spaceBelow)}px`,
    ...(openUp
      ? { bottom: `${window.innerHeight - rect.top + gap}px` }
      : { top: `${rect.bottom + gap}px` })
  };
};

const onDocumentMouseDown = (e: MouseEvent) => {
  const target = e.target as Node;
  if (triggerEl.value?.contains(target) || panelEl.value?.contains(target)) return;
  close();
};

const onScroll = (e: Event) => {
  if (!panelEl.value?.contains(e.target as Node)) close();
};
const close = () => {
  if (!isOpen.value) return;
  isOpen.value = false;
  document.removeEventListener('mousedown', onDocumentMouseDown, true);
  window.removeEventListener('resize', close);
  window.removeEventListener('scroll', onScroll, true);
};

const open = async () => {
  if (props.disabled || isOpen.value) return;
  isOpen.value = true;
  await nextTick();
  if (!isOpen.value) return;
  updatePosition();
  await nextTick();
  if (!isOpen.value) return;
  panelEl.value?.querySelector('.is-selected')?.scrollIntoView({block:'nearest'});
  document.addEventListener('mousedown', onDocumentMouseDown, true);
  window.addEventListener('resize', close);
  window.addEventListener('scroll', onScroll, true);
};

const toggle = () => (isOpen.value ? close() : open());

const select = (option: Option) => {
  if (option.disabled) return;
  emit('update:modelValue', option.value);
  emit('change', option.value);
  close();
  triggerEl.value?.focus({preventScroll:true});
};

const navigate = async (e: KeyboardEvent) => {
  if (e.key === 'Tab') {
    if (isOpen.value) {
      triggerEl.value?.focus({preventScroll:true});
      close();
    }
    return;
  }
  if (!['ArrowDown','ArrowUp','Escape','Home','End'].includes(e.key)) return;
  e.preventDefault();
  if (e.key === 'Escape') {
    close();
    triggerEl.value?.focus({preventScroll:true});
    return;
  }
  if (!isOpen.value) await open();
  const items = Array.from(panelEl.value?.querySelectorAll<HTMLButtonElement>('button:enabled') || []);
  if (!items.length) return;
  const i = items.findIndex(el => el === document.activeElement);
  const selected = items.findIndex(el => el.classList.contains('is-selected'));
  const last = items.length - 1;
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? last
    : i < 0 ? Math.max(0, selected) : (i + (e.key === 'ArrowDown' ? 1 : last)) % items.length;
  items[next].focus({preventScroll:true});
  items[next].scrollIntoView({block:'nearest'});
};

onBeforeUnmount(close);
</script>

<template>
  <div :class="['rc-select', isOpen ? 'is-open' : '', disabled ? 'is-disabled' : '']">
    <button ref="triggerEl" :aria-label="ariaLabel" :aria-expanded="isOpen" aria-haspopup="listbox" @keydown.stop="navigate" type="button" class="rc-select-trigger" :disabled="disabled" @click="toggle">
      <span v-if="current" class="rc-select-value rc-ellipsis">{{ current.label }}</span>
      <span v-else class="rc-select-placeholder rc-ellipsis">{{ placeholder }}</span>
      <Icon name="down" :size="13" class="rc-select-caret" />
    </button>

    <Teleport to="body">
      <Transition name="rc-select-fade">
        <div v-if="isOpen" ref="panelEl" role="listbox" @keydown.stop="navigate" class="rc-select-panel rc-scrollbar" :style="panelStyle">
          <button v-for="option in options" :key="option.value" type="button" role="option" :aria-selected="option.value === modelValue" :disabled="option.disabled" :title="option.label" :class="[
              'rc-select-option',
              option.value === modelValue ? 'is-selected' : '',
              option.disabled ? 'is-disabled' : ''
            ]" @click="select(option)">
            <span class="rc-select-option-main">
              <span class="rc-select-option-label rc-ellipsis">{{ option.label }}</span>
              <span v-if="option.description" class="rc-select-option-desc rc-ellipsis">{{ option.description }}</span>
            </span>
            <Icon v-if="option.value === modelValue" name="check" :size="14" class="rc-select-option-check" />
          </button>
          <p v-if="options.length === 0" class="rc-select-empty">暂无可选项</p>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped lang="scss">
.rc-select {
  position: relative;
  flex: 1;
  min-width: 120px;

  &.compact-select {
    flex: 0 1 auto;
    min-width: 92px;
    max-width: 210px;
  }
}

.rc-select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--rc-border);
  border-radius: 8px;
  background-color: var(--rc-panel);
  color: var(--rc-text);
  font-size: 13px;
  text-align: left;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &:hover:not(:disabled) {
    border-color: var(--rc-primary);
  }

  .rc-select-value,
  .rc-select-placeholder {
    min-width: 0;
  }
  .rc-select-placeholder {
    color: var(--rc-text-secondary);
  }
  .rc-select-caret {
    flex-shrink: 0;
    color: var(--rc-text-secondary);
    transition: transform 0.2s ease;
  }
}

.rc-select.is-open .rc-select-trigger {
  border-color: var(--rc-primary);
  box-shadow: 0 0 0 2px rgba(39, 145, 123, 0.12);

  .rc-select-caret {
    transform: rotate(180deg);
    color: var(--rc-primary);
  }
}

.rc-select.is-disabled .rc-select-trigger {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>

<style lang="scss">
.rc-select-panel {
  position: fixed;
  z-index: 2600;
  padding: 5px;
  border: 1px solid var(--rc-border);
  border-radius: 8px;
  background-color: var(--rc-panel);
  box-shadow: 0 8px 26px rgba(0,0,0,.14);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.rc-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border-radius: 8px;
  color: var(--rc-text);
  font-size: 13px;
  text-align: left;
  transition: background-color 0.15s ease;

  &:hover:not(:disabled),
  &:focus-visible {
    outline: none;
    background-color: var(--rc-hover);
  }

  &.is-selected {
    color: var(--rc-primary);
    background: color-mix(in srgb, var(--rc-primary) 11%, transparent);
    font-weight: 600;
  }

  &:focus-visible { box-shadow: inset 0 0 0 1px var(--rc-primary); }

  &.is-disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.rc-select-option-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rc-select-option-label {
  font-size: 13px;
}

.rc-select-option-desc {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--rc-text-secondary);
}

.rc-select-option-check {
  flex-shrink: 0;
}

.rc-select-empty {
  padding: 10px;
  color: var(--rc-text-secondary);
  font-size: 12.5px;
  text-align: center;
}

.rc-select-fade-enter-active,
.rc-select-fade-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
  transform-origin: top center;
}
.rc-select-fade-enter-from,
.rc-select-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
