# 项目规格书（SPEC.md）— 居家体态健身（有狐 & 柳共用版）

- **项目名称**：健身 / 居家体态健身（`couple-home-workout`） `v1.7.0`（`versionCode: 9`）
- **技术栈**：原生 HTML / CSS / JS 单页离线应用 + Capacitor 6 Android（包名 `com.youhu.coupleworkout`）
- **核心结构**：
  - `www/index.html`：单页完整应用（零外部 CDN，断网秒开；模块锚点见 `AGENTS.md`）。
  - `www/media/{youhu,liu,cardio,shared}/`：双人 + 燃脂 + 共享真人示范视频离线资源目录。
  - `android/app/src/main/java/com/youhu/coupleworkout/`：`MainActivity`、`VoiceCoachPlugin`、`WorkoutTimerService`、`ApkUpdaterPlugin`。
  - `capacitor.config.json`、`version.json`、`.github/workflows/android-apk.yml`。
- **已落地核心功能（截至 v1.7.0）**：
  1. 双人隔离：有狐（训练日 A/B + 燃脂日 + 健美日 + 自定义计划）与柳（全身 7 动作 + 燃脂日 + 健美日 + 每日复位 + 自定义计划），数据与主题隔离保存，备份格式向后兼容。
  2. 今日推荐：按上次主训练轮换推荐并一键开练；今日已练或连练 ≥3 天建议休息（柳可做每日复位），附推荐理由。
  3. 离线示范视频慢放/全屏；天梯肩胛下沉暂无视频，详情页以示意图+要点占位并标注「示范视频待补」。
  4. 燃脂日自由编排与纯自定义 HIIT 间歇计时（最多 3 组预设，自动跳转详情与打卡）。
  5. 原生离线中文 TTS + Android 14 后台保活计时（防双声）；边缘侧滑与系统返回分级接管。
  6. 打卡日历：连续火苗、8 枚里程碑徽章、月度统计、部位雷达、动作累计与当日明细。
  7. 动作详情：累计组数、PR、最近 10 次重量曲线；动作库可按动作名/部位/器械搜索。
  8. 字号下限（辅助字 ≥11.5px、正文 ≥13px）与标题/状态完整显示；全应用禁长按选字，仅输入框可复制。
  9. 双人数据 JSON 导出/复制/校验恢复；应用内多镜像自动更新，覆盖升级不丢数据。
