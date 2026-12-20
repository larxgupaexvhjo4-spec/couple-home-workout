# 项目规格书（SPEC.md）— 居家体态健身（有狐 & 柳共用版）

- **项目名称**：居家体态健身（`couple-home-workout`） v1.0.0
- **技术栈**：原生 HTML / CSS / JS 单页离线应用 + Capacitor 6 Android（包名 `com.youhu.coupleworkout`）
- **核心结构**：
  - `www/index.html`：单页完整应用（零外部 CDN，断网秒开）。
  - `www/media/youhu/` 与 `www/media/liu/`：双人 26 段超清真人示范视频离线资源目录。
  - `capacitor.config.json`、`version.json`、`.github/workflows/android-apk.yml`。
- **核心功能**：
  1. 右上角一键切换有狐（9 动作 A/B 交替）与柳（7 核心动作 + 2 每日复位），数据与主题隔离保存。
  2. 支持 26 段离线示范视频 0.25x / 0.5x / 0.75x / 1.0x 慢放与全屏放大。
  3. 高效燃脂日自由编排动作、倒计时跟练（5-4-3-2-1 自动弹详情页）与自动勾选打卡。
  4. 应用内免梯子多镜像自动检测更新（`version.json`）。
