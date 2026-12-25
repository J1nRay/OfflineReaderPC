import { ref, watch } from 'vue';
import { EventCode } from '../../../events';
import { snapshot, validate } from './library';
import { useMessage } from '../../hooks/message';

export const intervalHours = ref(Number(localStorage.getItem('backup-hours') ?? 24));
export const lastBackup = ref(Number(localStorage.getItem('backup-last') || 0));
export const writing = ref(false);
export const backupError = ref('');
let retryAfter = 0;

export async function runBackup(manual = false) {
  const now = Date.now();
  if (writing.value || (!manual && (!intervalHours.value || now < retryAfter ||
      now - lastBackup.value < intervalHours.value * 3600000))) return;
  writing.value = true;
  try {
    const data = validate(await snapshot());
    if (!data.books.length) {
      if (manual) useMessage().info('书库为空，已跳过本次备份');
      return;
    }
    lastBackup.value = await GLOBAL_IPC.invoke(EventCode.AUTO_BACKUP, JSON.stringify(data));
    localStorage.setItem('backup-last', String(lastBackup.value));
    backupError.value = '';
    if (manual) useMessage().success('已写入本机备份目录');
  } catch (e) {
    backupError.value = String(e);
    retryAfter = now + 3600000;
    useMessage().error('书库自动备份失败，请检查磁盘空间和目录权限');
  } finally {
    writing.value = false;
  }
}

export function scheduleBackup() {
  watch(intervalHours, hours => {
    localStorage.setItem('backup-hours', String(hours));
    void runBackup();
  });
  window.setTimeout(() => runBackup(), 5000);
  window.setInterval(() => runBackup(), 60000);
}
