export const EventCode = {
  CHOOSE_FOLDER: 'library-choose-folder',
  SCAN_FOLDER: 'library-scan-folder',
  AUTO_BACKUP: 'library-auto-backup',
  BACKUP_DIR: 'library-backup-dir',
  VOICE: 'reader-voice',
  VOICE_EVENT: 'reader-voice-event',
  PIN: 'window-pin',
  MINI: 'window-mini',
  QUICK_HIDE: 'window-quick-hide',
  /** 关闭窗口 */
  ASYNC_CLOSE_WINDOW: 'EVENT_CODE_ASYNC_CLOSE_WINDOW',
  /** 窗口最小化 */
  ASYNC_SET_WINDOW_MINIMIZE: 'EVENT_CODE_ASYNC_SET_WINDOW_MINIMIZE',
  /** 窗口最大化/还原 */
  ASYNC_SET_WINDOW_MAXIMIZE_OR_RESTORE: 'EVENT_CODE_ASYNC_SET_WINDOW_MAXIMIZE_OR_RESTORE',
  /** 窗口是否最大化 */
  ASYNC_WINDOW_IS_MAXIMIZE: 'EVENT_CODE_ASYNC_WINDOW_IS_MAXIMIZE',
  /** 窗口是否全屏 */
  ASYNC_WINDOW_IS_FULLSCREEN: 'EVENT_CODE_ASYNC_WINDOW_IS_FULLSCREEN',
  /** 设置全屏 */
  ASYNC_WINDOW_SET_FULLSCREEN: 'EVENT_CODE_ASYNC_WINDOW_SET_FULLSCREEN',
  /** 缩放窗口 */
  ASYNC_ZOOM_WINDOW: 'EVENT_CODE_ASYNC_ZOOM_WINDOW',
  /** 打开控制台 */
  /** 打开应用数据目录 */
  ASYNC_OPEN_APP_DATA_FOLDER: 'EVENT_CODE_ASYNC_OPEN_APP_DATA_FOLDER',
  /** 显示打开文件对话框 */
  ASYNC_SHOW_OPEN_FILE_DIALOG: 'EVENT_CODE_ASYNC_SHOW_OPEN_FILE_DIALOG',
  /** 页面加载完成 */
  ASYNC_DID_FINISH_LOAD: 'EVENT_CODE_ASYNC_DID_FINISH_LOAD',
  /** 是否开发环境 */
  SYNC_IS_DEV: 'EVENT_CODE_SYNC_IS_DEV',
  /** 获取用户目录路径 */
  SYNC_GET_USER_DATA_PATH: 'EVENT_CODE_SYNC_GET_USER_DATA_PATH'
} as const;

export type EventCodeType = typeof EventCode[keyof typeof EventCode];
