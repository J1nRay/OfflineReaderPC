<script setup lang="ts">
import { useSettingsStore } from '../store/settings';
import { shortcutLabel } from '../hooks/shortcut-key';
import { ref, onMounted, onUnmounted } from 'vue';

const settings = useSettingsStore();
const guide = ref<HTMLDialogElement>();
const toggle = () => {
  const el = guide.value;
  if (!el || document.querySelector('.rc-dialog-mask')) return;
  if (el.open) el.close();
  else {
    window.dispatchEvent(new Event('reader-help'));
    el.showModal();
    el.scrollTop = 0;
  }
};
const shortcut = (e: KeyboardEvent) => {
  if (e.key !== 'F1' || e.repeat) return;
  e.preventDefault();
  toggle();
};
onMounted(() => window.addEventListener('keydown', shortcut));
onUnmounted(() => window.removeEventListener('keydown', shortcut));
</script>

<template>
  <button class="help" title="使用指南 (F1)" @click="toggle">使用指南</button>
  <Teleport to="body">
    <dialog ref="guide" aria-labelledby="guide-title" @click.self="guide?.close()">
      <article>
        <header>
          <h2 id="guide-title">使用指南</h2>
          <button autofocus @click="guide?.close()">关闭　Esc</button>
        </header>
        <h3>导入 TXT 与 EPUB <kbd>Ctrl + O</kbd></h3>
        <p>在书架选择文件或一次拖入多本书。EPUB 支持未加密的文字章节与封面，不保留原排版和插图。检查书名、作者和章节数，再点「导入」。遇到乱码可换用 GBK 或 BIG5，章节数不对时请切换章节规则或新增规则。</p>
        <h3>整理书架 <kbd>Ctrl + F</kbd> 搜索</h3>
        <p>勾选封面右上角可跨页多选，点击「批量删除」后确认移入回收站。扫描到回收站里的书时点「还原原书」可保留阅读记录。拖到另一本书的中央建立分组，拖到左右边缘调整顺序。排序前请先清空搜索。拖到分组标签可移入，拖到「未分组」可移出。</p>
        <h3>阅读与翻页</h3>
        <p>点书封看详情，点「继续阅读」回到上次位置。阅读时点底部章名打开目录，使用工具栏调整字号、配色或开启自动阅读。</p>
        <p><kbd>{{ shortcutLabel(settings.options.shortcuts.ArrowLeft) }}</kbd> <kbd>{{ shortcutLabel(settings.options.shortcuts.ArrowRight) }}</kbd> 切换章节　 <kbd>↑</kbd> <kbd>↓</kbd> 滚动　 <kbd>空格</kbd> 向下翻页</p>
        <h3>双页与朗读</h3>
        <p><kbd>F7</kbd> 切换双页，使用方向键、滚轮或两侧箭头翻屏，窄窗口显示单页。按 <kbd>F6</kbd> 选择 Windows 本机语音和语速，从屏幕首行开始朗读。可暂停、继续或停止，关闭面板即停止。</p>
        <h3>阅读统计</h3>
        <p>在「最近阅读」切换日、近七天、月、年。点月份看日历，点日期看书单，点书名续读。关闭统计会保留历史，清空统计不会影响进度。旧版只记录每日总时长，无法补出书名。</p>
        <h3>搜索与定位</h3>
        <p>阅读时按 <kbd>Ctrl + F</kbd> 搜索全书，回车列出匹配片段。再次打开可接着查看本次搜索结果，换书后清除。小窗点击「•••」展开朗读、双页、配色等工具。点击跳转后按 <kbd>Alt + ←</kbd> 回到原处，<kbd>Alt + →</kbd> 前进。目录与书签跳转也会保留位置。</p>
        <h3>专注阅读</h3>
        <p>按 <kbd>{{ shortcutLabel(settings.options.shortcuts.F10) }}</kbd> 隐藏标题栏，移动鼠标唤出工具栏。双击正文或按 F11 全屏，Esc 退出。点左上角图标或按 <kbd>{{ shortcutLabel(settings.options.shortcuts['ctrl+b']) }}</kbd> 返回书架。在设置中点「自定义」后按下快捷键，Esc 取消。全局隐藏与恢复使用 Ctrl + Alt + 字母。</p>
        <h3>文件夹与自动备份</h3>
        <p>在书架点「关联文件夹」，扫描子目录中的 TXT 和 EPUB，确认后导入。以后点「增量扫描」仅预览新增或变更的文件。解除关联不影响书架。应用运行期间默认每天备份一次，保留最近 7 份，可在设置中调整周期、打开目录或关闭。</p>
        <h3>检查正文与校正旧书</h3>
        <p>点击「预览正文」搜索章名，按书切换编码和分章规则。批量调整请点「应用到全部 TXT」。右键旧书选择「从原始 TXT 校正」，核对迁移预览后另存校正版。只复制能定位的书签和笔记，进度找不到原段落时回到唯一匹配的章首，否则保持未读。</p>
        <h3>整理与备份</h3>
        <p>右键书籍可收藏、编辑、导出 TXT 或用当前正文重新解析副本。扫描预览标明新书、可追加章数和旧正文变化。追加时导入完整同名 TXT，原书必须唯一且旧章节完全一致。设置中的「数据与存储」可备份书库、合并备份及导出笔记。合并前核对跳过清单，已有书籍（含回收站）的笔记不会从备份补回。</p>
        <h3>书签与记录</h3>
        <p>在同一章内选中文字，右键选「设置书签」，可添加笔记。点工具栏的书签图标查看。清除阅读记录会重置进度，移出书架后可从回收站还原。</p>
      </article>
    </dialog>
  </Teleport>
</template>

<style scoped>
.help, header button { color: var(--rc-text-secondary); padding: 6px 10px; border-radius: 6px; }
button:hover { background: var(--rc-hover); color: var(--rc-text); }
dialog { margin: auto; width: min(560px, 92vw); max-height: 86vh; border: none; border-radius: 16px; color: var(--rc-text); background: var(--rc-panel); box-shadow: var(--rc-shadow); }
dialog::backdrop { background: #10292166; }
article { padding: 26px 32px 32px; user-select: text; }
header { display: flex; align-items: center; justify-content: space-between; }
h3 { font-size: 15px; margin: 22px 0 6px; }
p { color: var(--rc-text-secondary); line-height: 1.85; margin-top: 6px; }
kbd { font: 500 12px system-ui; padding: 2px 6px; border: 1px solid var(--rc-border); background: var(--rc-panel-2); color: var(--rc-text); border-radius: 5px; }
</style>
