# 健身（有狐 & 柳共用版）

100% 离线自包含的 Capacitor 安卓 APP（兼 PWA），支持右上角一键切换 **有狐（9 动作 · A/B 交替）** 与 **柳（7 核心动作 + 2 每日复位）**，两者主题色、动作库、重量备注、组数进度与打卡历史完全隔离保存。

> 当前版本**不包含 3D 动画 / Three.js / GIF 导出**，顶部 `#mediaStage` 已预留标准示范位，后续可直接挂载真人示范视频或动图。

## 在哪儿看 / 直接点开体验

- **网页版在线体验（手机/电脑浏览器直接点开，无需安装）**：
  - https://larxgupaexvhjo4-spec.github.io/couple-home-workout/www/
  - 备用（CDN 加速）：https://cdn.jsdelivr.net/gh/larxgupaexvhjo4-spec/couple-home-workout@main/www/index.html
- **安卓 APK 下载页（GitHub Release）**：
  - https://github.com/larxgupaexvhjo4-spec/couple-home-workout/releases/latest
- **国内免梯子直连下载 APK**：
  - https://hk.gh-proxy.org/https://github.com/larxgupaexvhjo4-spec/couple-home-workout/releases/download/v1.3.0/CoupleHomeWorkout-v1.3.0.apk
  - https://gh-proxy.org/https://github.com/larxgupaexvhjo4-spec/couple-home-workout/releases/download/v1.3.0/CoupleHomeWorkout-v1.3.0.apk
  - https://gh-proxy.com/https://github.com/larxgupaexvhjo4-spec/couple-home-workout/releases/download/v1.3.0/CoupleHomeWorkout-v1.3.0.apk
  - https://ghproxy.net/https://github.com/larxgupaexvhjo4-spec/couple-home-workout/releases/download/v1.3.0/CoupleHomeWorkout-v1.3.0.apk

> 提示：网页版链接需要仓库已开启 GitHub Pages（Settings → Pages → Source 选 `main` 分支根目录）。若暂时打不开，请先用上面的 APK 下载链接，或本地直接打开 `www/index.html`。

## 目录结构

- `www/index.html`：纯原生 HTML/CSS/JS 单页应用（零外部 CDN，断网秒开）
- `www/media/youhu/`：有狐 9 个动作的示范视频/动图预留目录
- `www/media/liu/`：柳 7+2 个动作的示范视频/动图预留目录
- `capacitor.config.json`：Capacitor 安卓应用配置（包名 `com.youhu.coupleworkout`，应用名 `健身`）
- `.github/workflows/android-apk.yml`：GitHub Actions 自动打包 APK 并发布 Release

## 本地直接预览

用手机或电脑浏览器直接打开 `www/index.html` 即可体验全部功能（动作库、双人切换、重量备注、逐组打卡、倒计时、体态纠偏清单、双人本周概览）。

## 后续替换标准示范视频 / 动图

1. 将 `.mp4` / `.webm` / `.mov` / `.gif` / `.webp` 放入 `www/media/youhu/` 或 `www/media/liu/`（文件名可对应页面显示的槽位路径，如 `01_lat_pulldown.mp4`）。
2. 打开 `www/index.html`，在 `USERS.youhu.exercises` 或 `USERS.liu.exercises` 对应项填入 `mediaUrl: 'media/youhu/01_lat_pulldown.mp4'`。
3. 运行 `npx cap sync android` 并重新打包 APK 即可离线播放。

## 通过 GitHub Actions 打包安卓 APK

1. 在 GitHub 新建仓库（如 `couple-home-workout`），推送本工程代码。
2. 推送版本标签（例如 `git tag v1.0.0 && git push origin v1.0.0`），或在仓库 **Actions → Build Android APK** 点击 **Run workflow** 手动触发。
3. 若需正式签名 APK（方便后续覆盖升级不丢打卡数据），可在仓库 Secrets 中配置：
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
   未配置时会自动生成可直接安装的 Debug APK（`CoupleHomeWorkout-v1.0.0.apk`）。
