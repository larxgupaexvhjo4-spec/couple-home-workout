## 已跑通功能
- 已升版至 `v1.4.0`（`versionCode: 5`）：燃脂间歇移除 3 个内置预设，改为纯自定义（初始带可删 `40/20` 胶囊，最多保留最新 3 组、满后自动替换最早）。
- 已将「前后剪刀跳」视频（`08_scissor_jacks.mp4`）精准裁掉前 2.0 秒（现约 5.0 秒，原片备份于 `_backups/`）。
- 新增屏幕左右边缘滑动与 Android `OnBackPressedCallback` 原生系统返回接管（灯箱/弹窗→子页→执行页→其他 Tab→首页，首页连按两次退出）。
## 刚改文件路径
- `www/index.html`、`www/media/cardio/08_scissor_jacks.mp4`、`android/app/src/main/java/com/youhu/coupleworkout/MainActivity.java`
- `package.json`、`package-lock.json`、`version.json`、`README.md`、`STATE.md`、`android/app/build.gradle`
## 遗留问题
- 本机无 JDK/Android SDK；待 GitHub Actions 编译发布 `v1.4.0` Release APK 后真机实测全面屏边缘返回手势。
## 下一步建议
- 约 2–3 分钟后确认 Actions 绿勾，手机打开 APP 自动更新至 `v1.4.0`，重点体验边缘滑动返回、剪刀跳视频与纯自定义 3 预设。
