# Windows 更新与本地发布

读者只访问 J1nRay/OfflineReaderPC 的 GitHub Releases。每天首次启动会读取签名和更新清单，确认后才下载安装包。常规 Git 推送不会发布更新。

## 首次准备

在受信任的 Windows 电脑上使用 Node.js 22、npm、Git 和 GitHub CLI。先运行 `npm ci`。配置好指向项目的 origin，登录有发布权限的 GitHub 账号。准备当前 Electron 版本的 x64 与 ia32 官方运行时，构建器也可以在线下载。

本项目已配置 Windows 本地签名。使用原维护者账号在项目目录运行 `./scripts/signing.ps1 -Check` 校验密钥。正式发布使用 `./scripts/signing.ps1 -Version 2.0.0`，每次替换为本次的新版本。它会调用下文的一键发布命令。

私钥和由 Windows DPAPI 保护的随机口令保存在当前用户的 `%LOCALAPPDATA%\OfflineReaderSigning`，公钥随源码提交。请保护并备份原 Windows 用户环境。单独复制该目录到另一台电脑不会迁移 DPAPI 解密能力。原项目已有公钥时不要重新初始化。

**仅限新建的独立项目**，可以使用 `./scripts/signing.ps1 -Initialize` 生成 Windows 本地密钥。若另需自行管理口令，可按以下方式代替自动初始化。

用 PowerShell 7 在仓库外选择一个新的私钥路径。口令请用密码管理器生成并单独备份。下面的初始化命令不访问 GitHub。

```powershell
$env:READER_SIGNING_KEY = Join-Path $HOME 'OfflineReader-signing.pem'
$env:READER_KEY_PASSWORD = Read-Host '私钥口令（至少 16 位）' -MaskInput
try {
  npm.cmd run release -- --init
} finally {
  Remove-Item Env:READER_KEY_PASSWORD
}
```

将加密私钥存放在只有维护者可读的目录，并完成离线备份。只提交生成的 `update-public.pem`。已有密钥时请勿重复初始化。没有公钥的构建会停用更新，开发环境也不会自动检查。项目签名无法消除 Windows 对未知发布者的提示。

## 本地演练

```powershell
npm.cmd test
npm.cmd run rehearse
node tests/update-desktop.cjs
```

演练只使用临时密钥，结果在 `release/rehearsal`。不要分发演练包。桌面测试使用独立书库，要求 `release/win-unpacked` 仍保留旧版解包产物，并使用模拟更新源、模拟版本比较和真实的 x64 演练包。不会执行安装器。

要复测 32 位应用，将匹配版本且校验通过的官方 ia32 运行时解压到 `release/runtime-ia32`，运行 `node tests/update-desktop.cjs --ia32`。现有桌面回归脚本支持传入 `--rehearsal`，例如 `node_modules\.bin\electron.cmd tests/desktop.cjs --rehearsal`。

发布前还需在隔离 Windows 环境实测 NSIS。用 1.9.0 建立 TXT、EPUB、书签、统计和解析规则等样本，在默认与自定义目录手动覆盖到第一版。另用同一测试公钥签署两个递增版本，在测试发布源验证立即重启、退出时安装、稍后、取消、断网和保存失败。测试 64 位和 32 位应用，检查安装目录、卸载项、用户数据目录及原书库。正式包必须使用项目公钥与官方源。

## 隔离安装回归

保留 1.9.0 的原始解包目录，运行 `node tests/nsis-build.cjs` 构建独立应用标识、独立书库和一次性密钥的安装包。依次运行 `./tests/nsis-run.ps1 -Arch x64` 和 `./tests/nsis-run.ps1 -Arch ia32`。这两条命令会实际安装 QA 应用并执行覆盖升级。验证后卸载对应的 OfflineReaderQA 程序，勿对个人阅读器执行卸载。测试包、测试公钥和模拟源不能用于正式发布。

## 正式发布

先将本次更新说明写入 `release-notes.md` 并提交。该文件可选，缺省时采用最新提交标题。确认 main 分支工作区干净、远端正确，且仅含准备公开的提交。设置上面的密钥路径和口令后执行以下命令，示例版本号需替换为比当前版本高的正式版本。

```powershell
try {
  npm.cmd run release -- 2.0.0
} finally {
  Remove-Item Env:READER_KEY_PASSWORD
}
```

命令会修改版本、运行测试、按架构打包、签名、提交版本文件、推送 main 和标签，并发布 GitHub Release。正式产物在 `release/publish/v版本号`，保留到发版结束。上传到草稿后按 GitHub 返回的 SHA-256 复核每个附件，通过后才公开。客户端使用 Ed25519 验证清单原文，再用清单中的 SHA-512 检查安装包。

## 中断与恢复

- 上传中断时保留原目录、提交和标签，重跑相同版本命令。脚本只补传缺失文件。若远端有不匹配附件，先人工检查草稿，禁止覆盖已发布版本。
- 若提交或标签创建中断，先检查 Git 状态、版本文件和本地标签，恢复一致后再重试。不要把不同提交的包混入同一个草稿。
- 读者验证失败时保留旧版，检查网络、存储空间和备份状态。若安装已经中断且阅读器无法启动，退出程序后从官方发布页重新覆盖安装。不要卸载或清除用户数据。当前没有自动回滚。
- 发布错误时撤下有问题的版本并发更高版本修复。计划换钥时需用旧钥签发带新公钥的过渡版，并为跳过过渡版的用户保留手动升级路径。私钥丢失且无备份或泄露时，停止使用该密钥，重新从可信渠道分发带新公钥的安装包。
