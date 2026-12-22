## 已跑通功能
- 已升版至 `v1.5.0`（`versionCode: 6`）：打卡日历新增「动作累计」（本月/全部切换、降序进度条、旧记录按模板估算）与当日按动作组数明细。
- 新增连续打卡火苗与 8 枚里程碑徽章墙（解锁弹窗庆祝）、训练时长自动统计（2×2 月度时长卡）、本周部位均衡四轴雷达图与提醒。
- 动作详情页新增累计组数、PR 徽章与最近 10 次重量进步 SVG 折线图；设置页新增「数据备份与恢复」（导出/复制/导入 JSON）。
- 本地 `360×780` 视口实测通过：零报错、零 404、零横向溢出、倒计时按钮单行高 `27px`、全流程闭环通过。
## 刚改文件路径
- `www/index.html`、`package.json`、`package-lock.json`、`android/app/build.gradle`
- `version.json`、`README.md`、`STATE.md`、`SPEC.md`、`AGENTS.md`
## 遗留问题
- 本机无 JDK/Android SDK；待 GitHub Actions 编译发布 `v1.5.0` Release APK 后真机确认自动更新与文件导出分享。
## 下一步建议
- 约 2–3 分钟后确认 Actions 绿勾，手机打开 APP 自动更新至 `v1.5.0`，体验动作累计、雷达图、重量曲线与备份功能。
