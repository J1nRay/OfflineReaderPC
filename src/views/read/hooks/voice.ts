import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { EventCode } from '../../../../events';
import { useTextContentStore } from '../../../store/text-content';
import { useDetailStore } from '../../../store/detail';
import { textRange, type useScrollTop } from './scrolltop';

export function useVoice(position: ReturnType<typeof useScrollTop>) {
  const reader = useTextContentStore(), detail = useDetailStore();
  const visible = ref(false), playing = ref(false), paused = ref(false);
  const voices = ref<string[]>([]), voice = ref(localStorage.getItem('voice') || '');
  const rate = ref(Number(localStorage.getItem('voice-rate') || 0));
  const status = ref('');
  let token = 0, paragraph = 0, offset = 0;
  let continuing = false;
  const send = (kind: string, text?: string) => GLOBAL_IPC.send(EventCode.VOICE,
    { kind, text, voice: voice.value, rate: rate.value, token });
  const stop = () => {
    token++;
    playing.value = paused.value = false;
    CSS.highlights.delete('voice');
    if (voices.value.length) status.value = '从当前可见位置开始';
    send('stop');
  };
  const close = () => {
    stop();
    visible.value = false;
    send('close');
  };
  const open = () => {
    if (visible.value) return close();
    voices.value = [];
    visible.value = true;
    status.value = '正在读取本机语音…';
    send('open');
  };
  const speak = async () => {
    if (!playing.value || paused.value) return;
    const index = reader.currentChapter?.index;
    if (index == null) return stop();
    const block = document.querySelector('.chapter-block[data-chapter-index="' + index + '"]');
    const row = block?.children[paragraph] as HTMLElement | undefined;
    if (!row) {
      if (index + 1 >= (detail.detailResult?.chapterList.length || 0)) {
        stop();
        status.value = '本书朗读结束';
        return;
      }
      const previous = token;
      continuing = true;
      try { await reader.nextChapter(true); await nextTick(); }
      finally { continuing = false; }
      if (token !== previous || reader.currentChapter?.index !== index + 1) return stop();
      paragraph = offset = 0;
      return void speak();
    }
    const text = row.textContent || '';
    if (offset >= text.length) {
      paragraph++;
      offset = 0;
      return void speak();
    }
    const chunk = text.slice(offset, offset + 160).match(/^[^。！？!?]*[。！？!?]?/)![0];
    const range = textRange(row, offset, chunk.length);
    if (range) {
      CSS.highlights.set('voice', new Highlight(range));
      const rect = range.getBoundingClientRect();
      const main = document.getElementById('main')!.getBoundingClientRect();
      if (position.spread.value || rect.top < main.top || rect.bottom > main.bottom - 85) {
        position.restore({ index, paragraph, offset, inset: 68 });
        position.schedule();
      }
    }
    status.value = '第 ' + (index + 1) + ' 章 · ' + (paragraph ? '第 ' + paragraph + ' 段' : '标题');
    offset += chunk.length;
    send('start', chunk);
  };
  const start = () => {
    const anchor = position.capture();
    if (!anchor || !voice.value) return;
    stop();
    paragraph = anchor.paragraph;
    offset = anchor.offset;
    playing.value = true;
    void speak();
  };
  let waiting = false;
  const pause = () => {
    if (!playing.value) return;
    paused.value = !paused.value;
    send(paused.value ? 'pause' : 'resume');
    if (!paused.value && waiting) { waiting = false; void speak(); }
  };
  const receive = (_: unknown, data: {kind: string; voices: string[]; token: number}) => {
    if (!visible.value) return;
    if (data.kind === 'voices') {
      voices.value = data.voices;
      if (!data.voices.includes(voice.value)) voice.value = data.voices.find(v => /huihui|yaoyao|kangkang/i.test(v)) || data.voices[0] || '';
      status.value = voice.value ? '从当前可见位置开始' : '未找到本机语音，请在 Windows 安装语音包';
    } else if (data.kind === 'done' && data.token === token && playing.value) {
      if (paused.value) waiting = true;
      else void speak();
    } else if (data.kind === 'error') {
      stop();
      voices.value = [];
      status.value = 'Windows 本机语音不可用，请检查语音包及音频设备';
    }
  };
  watch(playing, () => waiting = false, { flush: 'sync' });
  watch([voice, rate], () => {
    localStorage.setItem('voice', voice.value);
    localStorage.setItem('voice-rate', String(rate.value));
  });
  watch(() => reader.currentChapter?.url, () => { if (playing.value && !continuing) stop(); });
  onMounted(() => GLOBAL_IPC.on(EventCode.VOICE_EVENT, receive));
  onUnmounted(() => {
    close();
    GLOBAL_IPC.off(EventCode.VOICE_EVENT, receive);
  });
  return { visible, playing, paused, status, voices, voice, rate, start, pause, stop, open, close };
}
