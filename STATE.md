## 已跑通功能
- 已升版至 `v1.2.0`（`versionCode: 3`），窄屏防折行、原生后台保活计时/离屏语音、两步选计划页、置顶「切换训练日」及打卡自动返回均已就绪。
- 非燃脂日留在动作页原地倒计时，完成按钮移至视频下方放大（54px高）；组间休息卡片排为两行并新增「跳过休息」。
- 燃脂日动作全轮次完成后归入底部可撤回折叠区；「靠墙收下巴」与「门框展胸」已为双人拆为独立动作与独立视频。
- 底部导航改为「今日开练 / 打卡日历 / 设置」，动作库移入设置；设置新增独立声音与震动开关（本地持久化）。
## 刚改文件路径
- `package.json`、`package-lock.json`、`version.json`、`README.md`、`STATE.md`、`www/index.html`
- `android/app/build.gradle`、`android/app/src/main/AndroidManifest.xml`
- `android/app/src/main/java/com/youhu/coupleworkout/VoiceCoachPlugin.java`、`WorkoutTimerService.java`
## 遗留问题
- 本机无 JDK/Android SDK；待 GitHub Actions 编译发布 `v1.2.0` Release APK 后真机实测后台服务与语音。
## 下一步建议
- 约 2–3 分钟后确认 Actions 绿勾，手机打开 APP 自动更新至 `v1.2.0`，重点实测切后台 5-4-3-2-1 语音与通知栏倒计时。
