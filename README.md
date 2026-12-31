<a href="https://j1nray.github.io/OfflineReaderPC/"><img src="website/assets/cover.svg" alt="走进深夜图书馆，打开 OfflineReader 互动手册" width="100%"></a>

# OfflineReader

一款基于 **Electron + Vue 3** 的 Windows 桌面离线阅读器，支持本地 TXT 和 EPUB 文件。无书城、无广告，阅读可离线使用。检查和下载更新需要联网。

> 当前版本：`2.0.0` ｜ 作者：JinRay ｜ 许可证：MIT

**[下载 Windows 版](https://github.com/J1nRay/OfflineReaderPC/releases/latest)**　·　[走进深夜图书馆](https://j1nray.github.io/OfflineReaderPC/)　·　[应用更新](#应用更新)　·　[快速上手](#快速上手)　·　[功能特性](#功能特性)　·　[开发与打包](#快速开始)　·　[常见问题](#常见问题)

<p align="center"><strong>夜班馆员留下了三枚藏书印</strong><br><sub>点亮下方三幅小画，集齐后点票面领取藏书票。　<a href="#user-content-night-0">重来</a></sub></p>

<!-- stamps -->
<pre><span id="user-content-night-0">&emsp;<a href="#user-content-night-1"><img width="33.33%" align="top" alt="收集灯火印" src="website/assets/lamp0.svg"></a><a href="#user-content-night-2"><img width="33.33%" align="top" alt="收集猫爪印" src="website/assets/cat0.svg"></a><a href="#user-content-night-4"><img width="33.33%" align="top" alt="收集书页印" src="website/assets/book0.svg"></a>&emsp;</span> <span id="user-content-night-1">&emsp;<a href="#user-content-night-0"><img width="33.33%" align="top" alt="撤下灯火印" src="website/assets/lamp1.svg"></a><a href="#user-content-night-3"><img width="33.33%" align="top" alt="收集猫爪印" src="website/assets/cat0.svg"></a><a href="#user-content-night-5"><img width="33.33%" align="top" alt="收集书页印" src="website/assets/book0.svg"></a>&emsp;</span> <span id="user-content-night-2">&emsp;<a href="#user-content-night-3"><img width="33.33%" align="top" alt="收集灯火印" src="website/assets/lamp0.svg"></a><a href="#user-content-night-0"><img width="33.33%" align="top" alt="撤下猫爪印" src="website/assets/cat1.svg"></a><a href="#user-content-night-6"><img width="33.33%" align="top" alt="收集书页印" src="website/assets/book0.svg"></a>&emsp;</span> <span id="user-content-night-3">&emsp;<a href="#user-content-night-2"><img width="33.33%" align="top" alt="撤下灯火印" src="website/assets/lamp1.svg"></a><a href="#user-content-night-1"><img width="33.33%" align="top" alt="撤下猫爪印" src="website/assets/cat1.svg"></a><a href="#user-content-night-7"><img width="33.33%" align="top" alt="收集书页印" src="website/assets/book0.svg"></a>&emsp;</span> <span id="user-content-night-4">&emsp;<a href="#user-content-night-5"><img width="33.33%" align="top" alt="收集灯火印" src="website/assets/lamp0.svg"></a><a href="#user-content-night-6"><img width="33.33%" align="top" alt="收集猫爪印" src="website/assets/cat0.svg"></a><a href="#user-content-night-0"><img width="33.33%" align="top" alt="撤下书页印" src="website/assets/book1.svg"></a>&emsp;</span> <span id="user-content-night-5">&emsp;<a href="#user-content-night-4"><img width="33.33%" align="top" alt="撤下灯火印" src="website/assets/lamp1.svg"></a><a href="#user-content-night-7"><img width="33.33%" align="top" alt="收集猫爪印" src="website/assets/cat0.svg"></a><a href="#user-content-night-1"><img width="33.33%" align="top" alt="撤下书页印" src="website/assets/book1.svg"></a>&emsp;</span> <span id="user-content-night-6">&emsp;<a href="#user-content-night-7"><img width="33.33%" align="top" alt="收集灯火印" src="website/assets/lamp0.svg"></a><a href="#user-content-night-4"><img width="33.33%" align="top" alt="撤下猫爪印" src="website/assets/cat1.svg"></a><a href="#user-content-night-2"><img width="33.33%" align="top" alt="撤下书页印" src="website/assets/book1.svg"></a>&emsp;</span> <span id="user-content-night-7">&emsp;<a href="https://j1nray.github.io/OfflineReaderPC/#ticket"><img width="100%" align="top" alt="领取深夜图书馆藏书票" src="website/assets/ticket.svg"></a>&emsp;</span></pre>
<!-- /stamps -->

## 入馆与安装

<a href="https://j1nray.github.io/OfflineReaderPC/#chapter-01"><sub>☾　夜读手册 · 雨巷入口 ↗</sub></a>

在 [Windows 发布页](https://github.com/J1nRay/OfflineReaderPC/releases/latest) 选择安装包。64 位 Windows 通常选 **x64**，正在使用 32 位版的读者请选择 **ia32**。

从 1.9.0 或更早版本升级，先关闭阅读器，再手动覆盖安装一次，无需卸载。安装前请核对发布者仓库和文件名，Windows 可能提示未知发布者。

阅读无需联网。安装版每天首次启动时会联网检查更新，可在「设置 → 关于」关闭。发现新版本后，由你决定是否下载。

## 整理书架

<a href="https://j1nray.github.io/OfflineReaderPC/#chapter-02"><sub>☾　夜读手册 · 阁楼书架 ↗</sub></a>

在书架按 `Ctrl+O`，或把 TXT、EPUB 拖进窗口。导入 TXT 前先预览正文，确认编码、书名和章节。EPUB 支持未加密的文字书，提取正文，不保留插图和原版排版。

把一本书拖到另一本书的中央即可建组。拖到卡片左右边缘可以调整顺序。用 `Ctrl+F` 在当前分组里搜书名或作者。

经常给同一文件夹添书，可以在书架关联文件夹，之后点「增量扫描」。看完变更预览再决定导入哪些书。

## 灯下阅读

<a href="https://j1nray.github.io/OfflineReaderPC/#chapter-03"><sub>☾　夜读手册 · 窗边座椅 ↗</sub></a>

点书封查看目录，点卡片下方的按钮开始或继续阅读。按 `F7` 切换双页，窗口较窄时会自动显示单页。用 `←` 和 `→` 在双页模式里翻页。

按 `F10` 隐藏工具栏，按 `F11` 切换全屏。想歇一歇眼睛，按 `F6` 打开离线朗读，需要 Windows PowerShell 和对应语言的本机桌面语音。

阅读时按 `Ctrl+F` 搜索全书。点结果跳到原文，再按 `Alt+←` 回到刚才的位置。

## 书签与备份

<a href="https://j1nray.github.io/OfflineReaderPC/#chapter-04"><sub>☾　夜读手册 · 馆员书桌 ↗</sub></a>

选中同一章内的一段话，右键添加书签并写下备注。书签与笔记面板可以按关键词筛选，也能导出 Markdown。按 `Ctrl+B` 回到书架。

在「设置 → 数据与存储」里可以立即备份，或调整自动备份频率。默认每天备份，保留最近 7 份。备份包含正文、进度、分组、书签、笔记和回收站，使用明文 JSON，请妥善保管。

换电脑时用「从备份合并」导入。已有的记录优先，阅读时长、应用偏好和解析规则不会随书库迁移。

<!-- /night-guide -->

---

## 应用更新

1.9.0 用户需要从[官方发布页](https://github.com/J1nRay/OfflineReaderPC/releases)手动覆盖安装一次带更新功能的新版，无需卸载。请先关闭阅读器，确认安装包来源与架构。

带公钥的安装版每天首次启动时自动检查更新，可在「设置 → 关于」关闭或手动检查。检查不会上传书籍或阅读记录。发现新版后可跳过该版或确认下载，下载完成后可立即重启、退出时安装或稍后决定。选择稍后并退出后需重新下载。隐藏窗口和最小化不会触发安装。

维护者请参阅[本地签名、发布演练与恢复说明](RELEASING.md)。

## 1.9.0

最近阅读新增阅读统计。可切换日、近七天、月、年，点击月份或日期逐层查看各书时长，并从书单继续阅读。统计默认开启，关闭只停止新增计时。清空统计与清空阅读进度相互独立。统计仅保存在本机，不随书库备份迁移。

## 1.8.1

卷名等独立标题不再误报正文获取失败。点击阅读设置外部即可关闭。书架勾选封面右上角可跨页多选，点「批量删除」确认移入回收站。增量扫描发现已移入回收站的关联文件时，可直接还原原书并保留进度与笔记。

## 1.8.0

增量扫描会区分新书、可以追加的章节数、同名冲突和正文变化。只有旧章节完全一致才允许追加，确认时会再次核对。全书搜索按批次读取章节。构建后可用 `node_modules\.bin\electron.cmd tests/performance.cjs` 在隔离书库复测 1,000 章样书。

## 1.7.1

同一本书本次阅读中，Ctrl+F 会保留关键词、搜索结果和列表位置。小窗点击「•••」访问朗读、双页和配色等工具。

## 1.7.0

导入时点「预览正文」按章名抽查，可逐本修改编码，或将设置应用到所有 TXT。右键旧书选择「从原始 TXT 校正」，核对迁移结果再另存。进度依次恢复到原文位置、唯一对应的章首，无法确定则保持未读。没有唯一匹配的书签和笔记只留在原书。

## 1.6.3

清空书库统一提交，合并前列出跳过的书和笔记。恢复旧备份后重新扫描关联文件。

## 1.6.2 快捷键

在「设置 → 阅读快捷键」选择常用预设，或点击「自定义」直接按下单键、Ctrl / Alt / Shift 组合键。按 Esc 取消，点击「恢复默认」重置四项阅读操作。全局隐藏与恢复窗口单独设置，点击「自定义」后输入一个字母即可绑定 Ctrl + Alt + 该字母。

## 1.6.1 使用指南

- **回收站**　点击「清空回收站」，核对数量后确认永久删除。对应的正文、阅读进度、书签和笔记会一并删除。书架中的书和已有备份不受影响。
- **TXT 解析**　在设置中点击「展开全部规则」，用 ↑ 和 ↓ 调整同类内置与自定义规则的优先级。每类排在首位的规则用于下次导入。收起后只显示默认项。顺序保存在本机，不会改动已导入的书。
- **下拉选择**　支持方向键、Home、End、Enter 与 Esc。「设置 → 关于」中的 [GitHub 仓库](https://github.com/J1nRay/OfflineReaderPC) 通过系统默认浏览器打开。

## 1.6.0 使用指南

- **双页翻页**　在阅读页按 `F7` 切换。用左右方向键、PageUp / PageDown 或滚轮翻页。窗口较窄时自动显示单页。
- **EPUB**　可与 TXT 一起导入。按书内阅读顺序提取章节、正文和书籍信息。适用于未加密的文字书，不保留正文插图和原版排版。
- **离线朗读**　按 `F6` 打开朗读面板，选择 Windows 本机桌面语音和语速，可暂停、继续或停止。需要 Windows PowerShell 和对应语言的 System.Speech 语音。
- **自动备份**　在「设置 → 数据与存储」选择每小时、每天（默认）、每周或关闭，也可立即备份。程序运行时定期检查，退出期间错过的备份在下次启动后补做。空书库跳过。用户数据目录下的 `auto-backups` 保留最近 7 份明文 JSON，包含正文、进度、笔记、分组和回收站，不含应用设置。通过「从备份合并」恢复，请妥善保管。
- **文件夹增量扫描**　在书架关联文件夹，后续点击「增量扫描」。递归检查路径、文件大小和修改时间，预览新增和变化的文件后确认导入。不会后台监控，也不会因源文件被移除而删除书架上的书。

## 1.5.1 中文 TXT 兼容性

自动检测到 GB2312 时改用 GB18030 解码。旧书正文中的 U+E7FE 按全角空格显示，连续间距和书签字符偏移保持不变。若旧版已经把部分文字保存为替换字符（�），请从原始 TXT 重新导入，选择另存副本后核对正文。

## 1.5 使用指南

- **阅读**　按 `Ctrl+F` 搜索全书，回车执行，统计全部匹配并显示前 300 处。点击片段定位并高亮原文。用 `Alt+←` 和 `Alt+→` 在搜索、目录和书签跳转前后移动。历史仅保留在本次阅读中。
- **窗口**　按 `F10` 进入沉浸模式，移动鼠标显示工具栏。双击正文或按 `F11` 切换全屏。标题栏可切换置顶和阅读小窗。用左上角图标或 `Ctrl+B` 回书架。全局隐藏键默认关闭，可在设置中绑定 Ctrl+Alt 加字母。
- **书架**　右键书籍可收藏、编辑、换封面或导出 TXT。批量管理支持选择本页、移动分组和移入回收站。切换布局、搜索词、分组或排序会重置选择。
- **更新**　导入同名完整 TXT 后可另存副本，或在原书唯一且原有章节标题和段落均一致时追加新章。重新解析副本和导出 TXT 使用已入库的标题、正文，不保留原始文件字节。旧书缺章时请用原文件重新导入。
- **进度**　以章节正文长度和视口顶部字符位置计算。保存段落和字符偏移，旧书首次阅读时补算章节长度。最近阅读按本机日期统计，约每 5 秒写入一次，旧版记录仅有每日总时长。应用失焦或手动阅读闲置超过 3 分钟时暂停。
- **备份**　在设置的「数据与存储」中备份书库，含正文、书签、进度、封面、分组及回收站。明文 JSON 文件请妥善保管。合并时按书籍内部标识去重，已有记录优先，包括回收站中的书籍。应用偏好、解析规则与时长不随备份迁移。书签与笔记面板可按关键词筛选并导出 Markdown。

## 快速上手

- 校正乱码时请重新选择原始 TXT。已被保存为 � 的文字无法通过「用现有正文重新解析副本」找回。校正时原书不变，校正版的进度和书签独立保存。
- 在书架按 `Ctrl+O` 选择 TXT 或 EPUB，或直接拖入文件。导入 TXT 时检查编码、书名和章节预览后点「导入」。没有标题时会按最大行数切分，首个标题前的非空内容会保留为前言。
- 按 `Ctrl+F` 搜索当前分组，按 `Esc` 清空搜索。点击书封看目录，点击卡片下方的按钮直接开始或继续阅读。
- 按 `F1` 打开使用指南。阅读时选中同一章内的文字，右键可设置书签。
- 旧版已导入的正文不会自动重解析。若旧书缺章，可保留旧书并从原始 TXT 重新导入，核对内容后再决定是否移除旧书。

## 打包与验证

`npm run build:win` 生成 x64 安装包。可将 `READER_ELECTRON_DIST` 指向存有匹配版本和架构的官方 Electron ZIP 的目录。运行 `node --test tests/*.test.cjs` 检查分章、编码、备份和旧书迁移。运行 `node tests/voice.cjs` 静音验证 Windows 语音合成。构建后运行 `node_modules\.bin\electron.cmd tests/extensions.cjs` 验证扩展功能。构建后运行 `node_modules\.bin\electron.cmd tests/desktop.cjs`，在独立临时目录中测试打包后的应用，结果保存在 `release/check-*/checks.txt`。

Windows x64 同环境实测，按十进制 MB 计算。1.0.0 安装包 81.77 MB，解压后 297.63 MB。1.6.0 安装包约 71.84 MB，解压后约 232.78 MB。1.8.0 安装包 71.85 MB，解压后 232.80 MB。安装目录大小不含用户书库。

Vite 已打包前端和 Worker 依赖，发布时排除重复的 node_modules，保留简中、繁中和英文运行时语言包。后续若引入运行时外部模块或原生依赖，需同步调整 builder.cjs 并验证打包后的应用。

## 功能特性

### 书籍导入与解析

- 本地 TXT 和 EPUB 可通过文件选择、拖拽或文件夹扫描导入
- 自动检测文件编码（`jschardet`），使用 `iconv-lite` 解码，兼容常见中文编码
- 内置书名、作者、简介、章节标题解析规则，支持在设置页新增 / 编辑 / 删除自定义规则
- 未匹配到章节标题时，按「单章最大行数」自动切分章节
- TXT 读取与章节解析均在 Web Worker 中执行，避免阻塞界面

### 书架

- 卡片展示书名、作者、章节数、正文字数、阅读进度、上次阅读章节与最终章节
- 支持书名 / 作者搜索
- 支持创建分组（文件夹），拖拽书籍到另一本书中央即可合并创建分组；分组可重命名、删除
- 拖拽书籍到卡片左右边缘可调整排序，外部文件拖拽仍用于导入，两种手势按区域区分
- 移出书架后可在回收站还原，永久删除会同时删除正文与书签

### 阅读

- 连续章节渲染，滚动到底自动加载下一章，并对已读章节做裁剪以控制 DOM 体积
- 底部悬浮工具栏：上一章 / 下一章、章节目录（点击章节名弹出，支持搜索与输入序号跳转）、自动阅读、日间 / 夜间、护眼模式、书签、阅读设置
- 书签支持跨段落选择，同一章可保存多条书签片段，可填写备注；书签面板可查看原文、备注与时间并定位
- 自动阅读支持速度调节（px/s）
- 阅读设置：字体、字号、字间距、行间距、段落间距、正文宽度、字体粗细、背景配色
- 亮度支持「跟随系统」或手动调节，并提供护眼模式遮罩
- 阅读进度条支持「整本进度」与「按当前章节计算」两种口径
- 快捷键：`←` / `→` 上一章 / 下一章，`↑` / `↓` 滚动，`Space` 下一页，`Esc` 关闭面板

### 最近阅读

- 汇总有阅读记录的书籍，展示阅读进度、总字数、上次阅读章节等信息

### 设置与数据

- 主题：跟随系统 / 浅色 / 深色；界面缩放
- 阅读与滚动行为开关、章节解析规则管理
- 显示应用数据存储路径，一键打开目录，统计书籍 / 正文 / 书签 / 分组占用
- 清空书库：删除已导入书籍、章节正文、书签与分组，保留设置和解析规则

## 技术栈

| 分类 | 技术 |
| --- | --- |
| 桌面运行时 | Electron 31 |
| 前端框架 | Vue 3.5（`<script setup>` + TypeScript） |
| 状态管理 | Pinia 2 |
| 路由 | Vue Router 4（Hash 模式） |
| 构建 | Vite 5 + `vite-plugin-electron` |
| 样式 | SCSS + CSS 变量主题（无 UI 组件库） |
| 本地存储 | IndexedDB（原生封装，无 ORM） |
| 文本处理 | Web Worker + `iconv-lite` + `jschardet` |
| 打包 | electron-builder（NSIS） |

## 目录结构

```text
OfflineReaderPC/
├─ electron/                        # Electron 主进程
│  ├─ main.ts                       # 创建窗口、窗口控制、文件选择、数据目录等 IPC
│  ├─ preload.ts                    # 启动加载动画与 DOM 辅助
│  └─ electron-env.d.ts
├─ events/
│  └─ index.ts                      # 主进程 / 渲染进程共享的 IPC 事件常量
├─ public/
│  └─ icons/icon.ico                # 应用图标
├─ src/                             # 渲染进程
│  ├─ main.ts                       # 入口：初始化 IPC、Pinia、路由与 Core
│  ├─ App.vue                       # 根布局：标题栏、路由视图、消息、回到顶部、滚动记录
│  ├─ assets/                       # 默认封面等内置资源
│  ├─ components/                   # 通用组件
│  │  ├─ title-bar/                 # 自定义标题栏与导航
│  │  ├─ dialog/ · message/         # 对话框与全局消息
│  │  ├─ button/ · icon/ · select/  # 基础控件
│  │  ├─ number-stepper/            # 数字步进输入框
│  │  ├─ search-input/ · pagination/# 搜索与分页
│  │  ├─ menu/ · backtop/ · loading/# 右键菜单、回到顶部、加载动画
│  │  └─ parse-rule-dialog/         # TXT 解析规则编辑弹窗
│  ├─ core/
│  │  ├─ index.ts                   # Core：IPC / 日志 / 数据库初始化
│  │  ├─ ipc-renderer.ts            # ipcRenderer 封装
│  │  ├─ logger.ts · utils.ts · is.ts
│  │  ├─ font.ts                    # 内置字体列表
│  │  ├─ window/                    # 路由枚举、默认阅读样式
│  │  ├─ book/
│  │  │  ├─ book-parser.ts          # 书籍解析抽象基类、入库实体转换
│  │  │  └─ txt-parser/             # TXT 解析规则、章节切分与 Worker
│  │  └─ database/
│  │     ├─ index.ts                # IndexedDB 打开 / 建表 / 数据统计与清空
│  │     ├─ database.d.ts           # 各数据表实体类型
│  │     └─ store/                  # 单表封装（书架、分组、正文、书签、设置、规则）
│  ├─ hooks/                        # 消息提示、快捷键、分页等组合式函数
│  ├─ router/index.ts               # 路由表
│  ├─ store/                        # Pinia
│  │  ├─ bookshelf.ts · book-group.ts
│  │  ├─ bookmark.ts · detail.ts · text-content.ts
│  │  ├─ settings.ts · txt-parse-rules.ts
│  │  ├─ window.ts · scrolltop.ts · search.ts
│  │  └─ defined/settings.d.ts      # 设置数据结构
│  ├─ styles/index.scss             # 全局样式与主题变量
│  ├─ types/file.d.ts               # 文件相关类型
│  ├─ views/
│  │  ├─ bookshelf/                 # 书架页（导入、分组、排序）
│  │  ├─ detail/                    # 书籍详情页（简介、章节目录）
│  │  ├─ read/                      # 阅读页
│  │  │  ├─ components/             # 阅读设置、书签面板、章节目录
│  │  │  └─ hooks/                  # 书签、滚动逻辑
│  │  ├─ history/                   # 最近阅读页
│  │  └─ settings/                  # 设置页
│  ├─ worker/
│  │  ├─ index.ts                   # Worker 调用封装
│  │  └─ txt-file.ts                # 文件读取与编码检测
│  ├─ global.d.ts                   # 全局变量声明
│  └─ vite-env.d.ts
├─ index.html
├─ vite.config.ts                   # Vite + Electron 构建配置
├─ tsconfig.json / tsconfig.node.json
├─ builder.cjs                      # Windows 安装包打包脚本
└─ package.json
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9
- Windows（打包配置目前仅提供 Windows NSIS 目标）

### 安装与开发

```bash
npm install
npm run dev
```

`npm run dev` 会启动 Vite 开发服务器并由 `vite-plugin-electron` 自动拉起 Electron 窗口，支持热更新。

### 构建与打包

```bash
# 类型检查 + 构建渲染进程与主进程（输出 dist / dist-electron）
npm run build

# 生成 Windows x64 安装包（输出 release）
npm run build:win

# 生成 Windows ia32 安装包
npm run build:win:ia32
```

### 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动开发环境（Vite + Electron） |
| `npm run build:render` | `vue-tsc --noEmit` 类型检查 + `vite build` |
| `npm run build` | 同上 |
| `npm run build:win` | 构建并打包 Windows x64 安装包 |
| `npm run build:win:ia32` | 构建并打包 Windows ia32 安装包 |
| `npm run preview` | 预览构建后的前端产物 |

### 深夜图书馆网站

网站与桌面阅读器独立构建。使用 Node.js 20 或更高版本，在仓库根目录执行以下命令。

```bash
npm --prefix website ci
npm --prefix website run build
```

直接打开 `website/dist/readme.html` 体验本地版 README，或打开 `website/dist/index.html` 进入书房。桌面阅读器的 `npm run build` 无需安装网站依赖。安装了 Chrome 的环境可运行 `npm --prefix website test` 检查互动与导出。

四章手册直接取自本文件中集印区和 `<!-- /night-guide -->` 之间的内容，插画按章节顺序配对。网站在浏览器本地记录藏书印，不读取桌面端的书库。

将 `README.md`、`website/`、`RELEASING.md`、根目录的 `package.json` 或 `.github/workflows/website.yml` 的改动推送到 `main` 后，GitHub Actions 会自动构建网站并将 `website/dist/` 发布到 GitHub Pages。需要重新部署时，也可以在 Actions 中手动运行「OfflineReader Midnight Library」。

## 数据存储

应用数据全部保存在本地，不涉及任何网络请求。

- 存储位置：Electron `userData` 目录，Windows 默认为 `%APPDATA%\offline-reader-pc`
- 可在「设置 → 数据与存储」中查看路径、打开目录、查看占用并清空书库
- 数据库名：`OfflineReaderDatabase`（IndexedDB）

| 数据表 | 内容 |
| --- | --- |
| `store_bookshelf` | 书籍信息、章节列表、阅读进度、分组与排序 |
| `store_book_group` | 用户创建的分组 |
| `store_text_content` | 每章正文文本（按书 + 章节存储） |
| `store_bookmark` | 书签（一章一条，包含多个选区 `range` 与备注） |
| `store_settings` | 界面与阅读设置（变更后防抖 3 秒持久化） |
| `store_txt_parse_rule` | 自定义 TXT 章节解析规则 |

> 说明：清空书库只会删除前四张业务表的数据，设置与解析规则会保留。

## 实现要点

- **导入链路**：`worker/txt-file.ts` 读取文件并检测编码 → `core/book/txt-parser` 按规则解析书名 / 作者 / 简介 / 章节 → `BookParser.toDatabaseEntity()` 生成书架实体与分章正文 → 写入 IndexedDB 并更新 Pinia。
- **阅读链路**：`views/read` 将多个 `.chapter-block` 连续追加到 `#text-content`，根据滚动位置同步当前章节、更新进度与书架记录，并按需裁剪远离当前章节的 DOM。
- **自动阅读**：使用 `requestAnimationFrame` 驱动，通过独立的小数像素累积器再取整后写入 `scrollTop`（Chromium 会丢弃小数像素，直接逐帧累加会导致不滚动）。
- **设置持久化**：`SettingsStoreDatabase.watch()` 监听 Pinia 设置变化，防抖后写入 `store_settings`；读取时通过 `$patch` 合并，保证新增字段有默认值。
- **IPC**：事件常量统一放在 `events/index.ts`；主进程处理器在 `electron/main.ts` 注册，渲染进程通过全局 `GLOBAL_IPC` 调用。
- **轻量原则**：未引入任何 UI 组件库或网络模块，组件与样式均为项目内自研。

## 二次开发指引

### 新增页面

1. 在 `src/views/` 下创建页面组件；
2. 在 `src/router/index.ts` 注册路由；
3. 如需参与标题栏高亮或滚动位置记录，在 `src/core/window/index.ts` 的 `PagePath` 中补充枚举（`currentPath` 同时兼容 `/settings` 这类非枚举路径）。

### 新增设置项

1. 在 `src/store/defined/settings.d.ts` 中补充类型；
2. 在 `src/store/settings.ts` 的默认值中补充字段（缺省值会通过 `$patch` 兼容旧数据）；
3. 在设置页或阅读设置面板中绑定表单控件，保存会自动持久化。

### 新增数据表

1. 在 `src/core/database/index.ts` 的 `StoreName` 中增加表名，并提升 `Database.VERSION`；
2. 在 `createDatabase()` 中创建表与索引；
3. 参照 `src/core/database/store/base-store.ts` 新增单表封装，并挂到 `StoreMap`。

### 新增 IPC

1. 在 `events/index.ts` 中新增事件常量；
2. 在 `electron/main.ts` 中注册 `ipcMain` 处理器；
3. 渲染进程通过 `GLOBAL_IPC.send / sendSync` 调用，需要回传结果时使用 `event.sender.send`。

## 常见问题

**导入后章节识别不正确？**

在「设置 → TXT 解析」中调整章节标题规则或「单章最大行数」。规则支持正则与 `i / m / g` 标志，可先新增规则并观察示例是否匹配。

**应用数据在哪里？**

见「数据存储」章节，或在应用内「设置 → 数据与存储 → 打开目录」直接定位。

**清空书库会删除设置吗？**

不会。清空仅删除书籍、章节正文、书签和分组，主题、阅读设置与解析规则保留。

**开发环境窗口没有出现？**

确认 Node.js 版本满足要求，并检查终端中 Vite 与 Electron 是否有报错；主进程日志位于 `userData/logs`。

## 许可证

本项目基于 [MIT License](https://opensource.org/licenses/MIT) 开源，可自由使用、修改与分发。
