## 已跑通功能
- APP 已更名为「健身」，版本号升级至 `v1.1.0`（`versionCode: 2`），自动更新清单与下载通道已切换。
- 燃脂日：离线中文语音播报（准备开始/准备休息 5-4-3-2-1、开始/休息/训练完成）+ 视频下方大字倒计时面板。
- 非燃脂日：详情页右上角一键完组并自动进入组间休息，剩 5 秒弹回大字语音倒数开练；全部组数完成后折叠隐藏并语音提醒「动作完成」。
- 本地预览 `http://127.0.0.1:4173/` 已端到端实测通过并获用户确认满意。
## 刚改文件路径
- `package.json`、`package-lock.json`、`version.json`、`android/app/build.gradle`、`.gitignore`
- `.github/workflows/android-apk.yml`、`README.md`、`capacitor.config.json`、`www/index.html`
- `android/app/src/main/res/values/strings.xml`、`AndroidManifest.xml`、`MainActivity.java`、`VoiceCoachPlugin.java`
## 遗留问题
- 正在推送 `main` 并等待 GitHub Actions 编译发布 `v1.1.0` Release APK；本机无 JDK/Android SDK。
## 下一步建议
- Actions 打包完成后在手机打开 APP 触发自动更新，实测安卓真机离线中文 TTS 播报音量与覆盖安装。
