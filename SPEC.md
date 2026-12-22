# 项目规格书（SPEC.md）— 居家体态健身（有狐 & 柳共用版）

- **项目名称**：健身 / 居家体态健身（`couple-home-workout`） `v1.5.0`（`versionCode: 6`）
- **技术栈**：原生 HTML / CSS / JS 单页离线应用 + Capacitor 6 Android（包名 `com.youhu.coupleworkout`）
- **核心结构**：
  - `www/index.html`：单页完整应用（零外部 CDN，断网秒开；模块行号见 `AGENTS.md`）。
  - `www/media/{youhu,liu,cardio,shared}/`：双人 + 燃脂 + 共享超清真人示范视频离线资源目录。
  - `android/app/src/main/java/com/youhu/coupleworkout/`：`MainActivity`、`VoiceCoachPlugin`、`WorkoutTimerService`、`ApkUpdaterPlugin`。
  - `capacitor.config.json`、`version.json`、`.github/workflows/android-apk.yml`。
- **已落地核心功能（截至 v1.5.0）**：
  1. 右上角一键切换有狐（9 动作 A/B 交替）与柳（7 核心动作 + 2 每日复位），数据与主题隔离保存。
  2. 支持 26+ 段离线示范视频 0.25x / 0.5x / 0.75x / 1.0x 慢放与全屏放大（`v1.4.0` 已裁剪刀跳前 2 秒）。
  3. 高效燃脂日自由编排与纯自定义 HIIT 间歇计时（初始带可删 `40/20`，最多保留最新 3 组，5-4-3-2-1 自动跳转详情与打卡）。
  4. 原生离线中文 TTS 播报 + Android 14 `mediaPlayback` 后台保活前台计时服务（前后台隔离防双声重叠）。
  5. 屏幕左右边缘滑动返回与 Android `OnBackPressedCallback` 原生系统返回分级接管。
  6. 打卡日历升级：动作累计卡片（本月/全部、降序进度条、旧记录按模板均分估算）、当日按动作明细、连续打卡火苗与 8 枚里程碑徽章墙及解锁弹窗、2×2 月度时长统计、本周部位均衡四轴雷达图与提醒。
  7. 动作详情页记录累计组数、PR 徽章与最近 10 次重量进步 SVG 折线图；设置页支持双人数据 JSON 一键导出/复制/校验覆盖恢复。
  8. 应用内免翻墙多镜像自动检测更新（`version.json` + 固定签名覆盖升级不丢数据）。
