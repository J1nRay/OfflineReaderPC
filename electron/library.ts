import { app, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { EventCode } from '../events';

export async function scanFolder(root: string) {
  const files: { path: string; version: string }[] = [];
  let skipped = 0;
  const walk = async (dir: string) => {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
      const file = path.join(dir, entry.name);
      try {
        if (entry.isDirectory()) await walk(file);
        else if (entry.isFile() && /\.(txt|text|epub)$/i.test(entry.name)) {
          const stat = await fs.stat(file);
          files.push({ path: file, version: stat.size + ':' + stat.mtimeMs });
        }
      } catch { skipped++; }
    }
  };
  await walk(root);
  return { files, skipped };
}

const backupDir = () => path.join(app.getPath('userData'), 'auto-backups');
export async function writeBackup(json: string) {
  if (typeof json !== 'string' || !json.startsWith('{"format":"OfflineReader/1",')) throw new Error('备份格式错误');
  const dir = backupDir();
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, 'reader-auto-' + Date.now() + '.json');
  await fs.writeFile(file + '.tmp', json, { encoding: 'utf8', flag: 'wx' });
  await fs.rename(file + '.tmp', file);
  const names = (await fs.readdir(dir)).filter(n => /^reader-auto-\d{13}\.json$/.test(n)).sort();
  for (const old of names.slice(0, -7)) await fs.unlink(path.join(dir, old));
  return Date.now();
}

export function registerLibrary() {
  ipcMain.handle(EventCode.CHOOSE_FOLDER, async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'], title: '关联本地书籍文件夹' });
    return result.filePaths[0] || '';
  });
  ipcMain.handle(EventCode.SCAN_FOLDER, (_, dir: string) => scanFolder(dir));
  ipcMain.handle(EventCode.AUTO_BACKUP, (_, json: string) => writeBackup(json));
  ipcMain.handle(EventCode.BACKUP_DIR, async () => {
    await fs.mkdir(backupDir(), { recursive: true });
    return shell.openPath(backupDir());
  });
}
