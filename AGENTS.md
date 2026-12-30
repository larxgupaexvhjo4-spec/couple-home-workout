# AGENTS.md — 居家体态健身（`couple-home-workout`）

> 本文件专为任意连上 GitHub 的 AI 工具编写，目标是**用最少 Token 精准定位并修改**。

## 1. 开工铁律
1. 开工只读 `STATE.md` + 本文件；按需再读 `SPEC.md`、`RULES.md`。
2. **严禁整文件通读 `www/index.html`（约 8,300 行）**，必须按下方行号/锚点关键词切片读取 150–300 行。
3. 本机无 JDK / Android SDK：不跑本地 Gradle 编译；改完运行 `npx cap sync android` + 静态校验，推送触发 GitHub Actions。
4. 只改点名模块；完工必更新 `STATE.md`（≤ 20 行）；严禁写入任何签名密码、Token 或私钥。
5. **全应用禁长按选字（铁律）**：渲染内容（卡片、菜单、按钮、标签、弹窗、日历、动作库、设置等）长按一律不许选字、不许弹出系统复制/分享/全选菜单；**只有正在打字的输入框**（`input`/`textarea`/`contenteditable`）可以长按选字复制。靠 `www/index.html` 顶部全局 CSS（`user-select:none` + 输入框例外）与脚本开头 `selectstart`/`contextmenu` 守卫实现，**严禁删除或弱化**；新增界面/功能必须遵守，验收时逐页长按检查。

## 2. 项目快照
- **应用名 / 版本**：`健身` · `v1.9.7`（`versionCode: 19`）｜**包名**：`com.youhu.coupleworkout`
- **技术栈**：原生 HTML/CSS/JS 单页离线应用 + Capacitor 6 Android + 离线 MP4 视频
- **在线试玩**：`https://larxgupaexvhjo4-spec.github.io/couple-home-workout/www/`
- **GitHub 仓**：`https://github.com/larxgupaexvhjo4-spec/couple-home-workout`

## 3. `www/index.html` 精准模块坐标表（基准 `v1.5.0`，行号已漂移，优先用锚点搜索）

> v1.9.7 锚点：50 肌群数据 `www/data/muscle50.js`（682 份额左右合并+柳生理期293）、男女几何 `www/data/muscle50-{male,female}.js` 懒加载、引擎 `www/js/muscle50-engine.js`；`PRO_GROUPS`/`BASE_GROUPS`(12)/`exShareMap50`/`baseGroupsOf`/`mountBody50`/`isPeriodDay`/`togglePeriodDay`；校验 `node scripts/validate-v196.js`。
> v1.8.0 锚点：`getOverloadAdvice`/`getWeekPlan`/`shouldShowReminder`、`computeMilestones`+`syncUnlockedBadges`（20 徽章）、`renderWeekPlan`/`renderReminderBanner`/`openWarmStretch`、存储键 `UNLOCKED_BADGES`、提醒开关在 `prefs.reminderEnabled`。**身体数据与训练分享图用户明确不要，已于 v1.9.0 整模块删除，勿再加回。**

| 行号范围 | 模块 | 定位锚点（可直接搜索） |
|---|---|---|
| `L17–L1798` | CSS 样式区（含 360px 窄屏与 v1.5.0 新卡片样式） | `<style>` / `</style>` |
| `L1800–L2547` | HTML 页面骨架与弹窗 DOM（含备份页/里程碑弹窗） | `<body>` |
| `L2548–L2960` | 动作与燃脂数据区 | `CARDIO_EXERCISES` (`L2587`)、`CARDIO_MODE_ITEMS` (`L2669`)、`USERS` (`L2682`) |
| `L2961–L3204` | 全局状态与 HIIT 常量 | `HIIT_WORK_MIN` (`L2979`)、`const state` (`L3035`) |
| `L3205–L3453` | v1.5.0 统计/时长/里程碑/重量解析核心函数 | `SESSION_STALE_MS` (`L3208`)、`getCheckinExerciseBreakdown`、`computeStreakStats` |
| `L3454–L4064` | 离线语音播报（TTS / WebSpeech / WebAudio） | `HIIT_VOICE_CUES`、`speakHiitVoice`、`speakCountdownDigit` |
| `L4065–L4772` | HIIT 纯自定义 3 预设、抽屉与计时器 | `renderHiitPresets` (`L4065`)、`renderHiitCustomDrawer` (`L4088`)、`stopHiitAndResetToIdle` (`L4450`)、`startHiitTimer` (`L4683`) |
| `L4773–L5425` | 示范视频、慢放、灯箱、动作详情与重量曲线 | `renderMediaStage` (`L5114`)、`renderMediaLightbox` (`L5169`)、`renderDetailPage` (`L5371`) |
| `L5426–L5792` | 训练主页、打卡卡片与燃脂自由编排器 | `renderModePicker` (`L5441`)、`renderWorkoutTab` (`L5508`)、`renderCardioEditorPage` (`L5674`) |
| `L5793–L6410` | 动作库、设置菜单、备份页、雷达图与日历页 | `renderLibraryTab` (`L5796`)、`renderSettingsMenu` (`L5834`)、`renderBackupPage` (`L5890`)、`renderCalendarRadar` (`L6044`)、`renderCalendarPage` (`L6138`) |
| `L6411–L7038` | 事件绑定、全面屏边缘侧滑返回与初始化 | `window.__handleNativeBack` (`L6467`)、`initEdgeSwipeBack` (`L6477`) |
| `L7039–L7326` | 版本号常量与免翻墙自动更新弹窗 | `APP_VERSION` (`L7042`)、`renderUpdateModalState` (`L7187`)、`checkForUpdates` (`L7230`) |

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
- **版本号逢十进位**：如 v1.9.9 后为 v2.0.0，不用 v1.9.40（三个 App 通用）。
