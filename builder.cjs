/* 轻量打包脚本：读取 package.json 版本，产出 Windows 安装包 */
const builder = require('electron-builder');
const fs = require('fs');
const path = require('path');

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));
const Platform = builder.Platform;

const args = process.argv.slice(2);
const isWin32 = args.some(a => a.startsWith('--win32'));
const archArg = args.find(a => a.startsWith('--win32='));
const arch = archArg ? archArg.split('=')[1] : 'x64';

const output = process.env.READER_BUILD_DIR;
const cache = path.join(__dirname, 'node_modules', '.cache', 'reader');
const archive = path.join(cache, `electron-v${require('electron/package.json').version}-win32-${arch}.zip`);

(async () => {
  if (!isWin32) {
    console.log('仅配置了 Windows 打包，请使用 --win32');
    return;
  }
  await builder.build({
    // Only scripts/release.mjs may upload the complete, signed set of artifacts.
    publish: 'never',
    targets: Platform.WINDOWS.createTarget(['nsis'], arch === 'ia32' ? builder.Arch.ia32 : builder.Arch.x64),
    config: {
      electronDist: process.env.READER_ELECTRON_DIST || (fs.existsSync(archive) ? cache : undefined),
      compression: 'maximum',
      electronLanguages: ['zh-CN', 'zh-TW', 'en-US'],
      appId: 'com.offlinereader.pc',
      productName: 'OfflineReader',
      directories: { output: output || 'release' },
      ...(output ? {artifactName: 'OfflineReader-'+pkg.version+'-'+arch+'.exe'} : {}),
      files: ['dist', 'dist-electron', '!node_modules/**/*'],
      win: {
        icon: 'public/icons/icon.ico',
        target: ['nsis']
      },
      nsis: {
        oneClick: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true
      }
    }
  });
  console.log(`build success, version: ${pkg.version}`);
})();
