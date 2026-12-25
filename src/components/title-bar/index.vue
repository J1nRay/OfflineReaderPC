<script lang="ts" setup>
import HelpGuide from '../HelpGuide.vue';
import { storeToRefs } from 'pinia';
import { useRouter } from 'vue-router';
import { useWindowStore } from '../../store/window';
import { PagePath } from '../../core/window';
import Icon from '../icon/index.vue';

const router = useRouter();
const desktop = useWindowStore();
const { isMaximize, isFullScreen, currentPath } = storeToRefs(useWindowStore());
const { minimize, maximizeOrRestore, close, setFullScreen } = useWindowStore();

const NAVS: { path: PagePath | '/settings'; label: string; icon: string }[] = [
  { path: PagePath.BOOKSHELF, label: '书架', icon: 'book' },
  { path: PagePath.HISTORY, label: '最近阅读', icon: 'history' },
  { path: '/settings', label: '设置', icon: 'settings' }
];

const go = (path: string) => router.push(path);
</script>

<template>
  <header class="rc-title-bar rc-drag-region">
    <button class="rc-title-bar-logo rc-no-drag" title="返回书架" @click="go(PagePath.BOOKSHELF)">
      <img src="/icons/mark.png" width="30" height="30" alt="" />
      <span class="rc-title-bar-name">OfflineReader</span>
    </button>

    <nav class="rc-title-bar-nav rc-no-drag">
      <button
        v-for="nav in NAVS"
        :key="nav.path"
        :class="['rc-nav-item', currentPath === nav.path ? 'active' : '']"
        @click="go(nav.path)"
      >
        <Icon :name="nav.icon" :size="15" />
        <span>{{ nav.label }}</span>
      </button>
      <HelpGuide />
    </nav>

    <div class="rc-title-bar-actions rc-no-drag">
      <button class="rc-win-btn pin" :class="{pinned: desktop.pinned}" :title="desktop.pinned ? '取消置顶' : '窗口置顶'" @click="desktop.pin()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12M8 3v7l-3 4v1h14v-1l-3-4V3M12 15v7"/></svg>
      </button>
      <button v-if="desktop.isReadPage || desktop.mini" class="rc-win-btn" title="切换小窗" @click="desktop.toggleMini()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="11" y="10" width="8" height="7" fill="currentColor"/></svg>
      </button>
      <button class="rc-win-btn" title="全屏"  @click="setFullScreen(!isFullScreen)">
        <Icon :name="isFullScreen ? 'compress' : 'fullscreen'" :size="15" />
      </button>
      <button class="rc-win-btn" title="最小化" @click="minimize">
        <Icon name="minimize" :size="15" />
      </button>
      <button class="rc-win-btn" title="最大化/还原" @click="maximizeOrRestore">
        <Icon :name="isMaximize ? 'restore' : 'maximize'" :size="14" />
      </button>
      <button class="rc-win-btn close" title="关闭" @click="close">
        <Icon name="close" :size="15" />
      </button>
    </div>
  </header>
</template>

<style scoped lang="scss">
.rc-title-bar {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  height: var(--rc-title-bar-height);
  padding-left: 14px;
  border-bottom: 1px solid var(--rc-border);
  background-color: var(--rc-header-color);
}

.rc-title-bar-logo {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--rc-primary);

  .rc-title-bar-name {
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.3px;
    color: var(--rc-text);
  }
}

.rc-title-bar-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: 28px;
}

.rc-nav-item {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 6px;
  color: var(--rc-text-secondary);
  transition: all 0.2s ease;

  &:hover {
    background-color: var(--rc-hover);
    color: var(--rc-text);
  }
  &.active {
    background-color: var(--rc-hover);
    color: var(--rc-text);
    font-weight: 600;
  }
}

.rc-title-bar-actions {
  display: flex;
  align-items: center;
  margin-left: auto;
  height: 100%;
}

.rc-win-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 100%;
  color: var(--rc-text-secondary);
  transition: background-color 0.2s ease, color 0.2s ease;

  &:hover {
    background-color: var(--rc-hover);
    color: var(--rc-text);
  }
  &.pinned { background: var(--rc-hover); color: var(--rc-primary); }
  &.close:hover {
    background-color: var(--rc-danger);
    color: #fff;
  }
}
</style>
