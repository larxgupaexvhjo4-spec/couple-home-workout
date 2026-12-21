## 已跑通功能
- 已升版并推送 `v1.3.0`（`versionCode: 4`）：燃脂间歇计时新增「自定义」展开抽屉（`-5/+5` 与直接输入训练/休息秒数）、双人独立保存最多 6 个常用预设及一键删除。
- 支持 `0s` 无休息连练模式，规则显示 `无休息`，最后 5 秒语音改为「准备切换」并无缝切入下一动作。
- 沿用 `v1.2.0` 全部已跑通能力（窄屏防折行、原生后台保活计时/离屏语音、两步选计划页、打卡自动返回、独立声音与震动开关）。
## 刚改文件路径
- `package.json`、`package-lock.json`、`version.json`、`README.md`、`STATE.md`
- `www/index.html`、`android/app/build.gradle`、`android/app/src/main/assets/public/index.html`
## 遗留问题
- 本机无 JDK/Android SDK；待 GitHub Actions 编译发布 `v1.3.0` Release APK 后真机实测。
- 详情页顶部提示条在 `360px` 窄屏有既有轻微省略号截断，可按需后续单独优化。
## 下一步建议
- 约 2–3 分钟后确认 Actions 绿勾，手机打开 APP 自动更新至 `v1.3.0` 并体验自定义时长与无休息连练。
