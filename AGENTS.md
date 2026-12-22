# AGENTS.md — 居家体态健身（`couple-home-workout`）

> 本文件专为任意连上 GitHub 的 AI 工具编写，目标是**用最少 Token 精准定位并修改**。

## 1. 开工铁律
1. 开工只读 `STATE.md` + 本文件；按需再读 `SPEC.md`、`RULES.md`。
2. **严禁整文件通读 `www/index.html`（6,178 行 / 283.7 KB）**，必须按下方行号/锚点关键词切片读取 150–300 行。
3. 本机无 JDK / Android SDK：不跑本地 Gradle 编译；改完运行 `npx cap sync android` + 静态校验，推送触发 GitHub Actions。
4. 只改点名模块；完工必更新 `STATE.md`（≤ 20 行）；严禁写入任何签名密码、Token 或私钥。

## 2. 项目快照
- **应用名 / 版本**：`健身` · `v1.4.0`（`versionCode: 5`）｜**包名**：`com.youhu.coupleworkout`
- **技术栈**：原生 HTML/CSS/JS 单页离线应用 + Capacitor 6 Android + 离线 MP4 视频
- **在线试玩**：`https://larxgupaexvhjo4-spec.github.io/couple-home-workout/www/`
- **GitHub 仓**：`https://github.com/larxgupaexvhjo4-spec/couple-home-workout`

## 3. `www/index.html` 精准模块坐标表（基准 commit `c84f9e4`）

| 行号范围 | 模块 | 定位锚点（可直接搜索） |
|---|---|---|
| `L17–L1602` | CSS 样式区（含 360px 窄屏与按钮防换行） | `<style>` / `</style>` |
| `L1604–L2208` | HTML 页面骨架与弹窗 DOM | `<body>` |
| `L2209–L2622` | 动作与燃脂数据区 | `CARDIO_EXERCISES` (`L2249`)、`CARDIO_MODE_ITEMS` (`L2331`)、`USERS` (`L2344`) |
| `L2623–L2860` | 全局状态与 HIIT 常量 | `HIIT_WORK_MIN` (`L2640`)、`const state` (`L2696`) |
| `L2861–L3470` | 离线语音播报（TTS / WebSpeech / WebAudio） | `HIIT_VOICE_CUES` (`L2864`)、`speakHiitVoice` (`L3034`)、`speakCountdownDigit` (`L3052`) |
| `L3472–L4177` | HIIT 纯自定义 3 预设、抽屉与计时器 | `renderHiitPresets` (`L3472`)、`renderHiitCustomDrawer` (`L3495`)、`stopHiitAndResetToIdle` (`L3856`)、`startHiitTimer` (`L4089`) |
| `L4178–L4752` | 示范视频、慢放、全屏灯箱与动作详情页 | `renderMediaStage` (`L4519`)、`renderMediaLightbox` (`L4574`)、`renderDetailPage` (`L4700`) |
| `L4753–L5096` | 训练主页、打卡卡片与燃脂自由编排器 | `renderModePicker` (`L4768`)、`renderWorkoutTab` (`L4815`)、`renderCardioEditorPage` (`L4978`) |
| `L5097–L5343` | 动作库、设置菜单、成员/体态/日历页 | `renderLibraryTab` (`L5100`)、`renderSettingsMenu` (`L5138`)、`renderCalendarPage` (`L5181`) |
| `L5344–L5866` | 事件绑定、全面屏边缘侧滑返回与初始化 | `window.__handleNativeBack` (`L5393`)、`initEdgeSwipeBack` (`L5403`) |
| `L5867–L6176` | 版本号常量与免翻墙自动更新弹窗 | `APP_VERSION` (`L5870`)、`renderUpdateModalState` (`L6015`)、`checkForUpdates` (`L6058`) |

> 离线视频目录：`www/media/{youhu,liu,cardio,shared}/`（H.264 MP4）；原片备份在 `_backups/`（已 `.gitignore`，勿扫勿提交）。

## 4. 原生 Java 插件地图（`android/app/src/main/java/com/youhu/coupleworkout/`）
- `MainActivity.java`：注册插件 + `OnBackPressedCallback` 分级接管系统返回键。
- `VoiceCoachPlugin.java`：Android 原生离线中文 TTS（`warmup`/`speak`/`stop`/`setAudioPrefs`）。
- `WorkoutTimerService.java`：Android 14 `mediaPlayback` 后台保活前台计时 + 超时 `WakeLock` + 防双声重叠。
- `ApkUpdaterPlugin.java`：多镜像免翻墙 APK 校验与调起覆盖安装。

## 5. 验收与发版速查
- **360px 护栏**：按钮必带 `white-space: nowrap; flex-shrink: 0;`（禁「开始/暂停」折两行）；倒计时用 `clamp(...)`。
- **发版 6 处版本号同步**：`package.json`、`package-lock.json`（根与 `packages[""]`）、`android/app/build.gradle`（`versionName` + 递增 `versionCode`）、`version.json`、`www/index.html`（`APP_VERSION`/`APP_VERSION_CODE`）、`README.md` 4 条免翻墙链接。
- **CI 打包**：推 `main` 或 `v*` 标签自动运行 `.github/workflows/android-apk.yml`（纯改文档提交加 `[skip ci]`）。
- **云盘回写**：发版后提醒用户/同步刷新 Google Drive `09_APP与制作/APP速查卡_居家体态健身` 版本号。
