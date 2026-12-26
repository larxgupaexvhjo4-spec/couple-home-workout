## 已跑通功能
- 版本 `v1.6.1` / `versionCode 8`：修复长按选字弹系统复制菜单——全应用渲染内容禁选字，仅打字输入框（重量/HIIT 时长/备份粘贴与导出预览）可长按复制；规则已写入 AGENTS.md/RULES.md 防复发。
- v1.6.0 功能保留：有狐和柳健美日、自定义计划自选动作、上背体态动作及 15 段共用示范视频、设置页视频来源署名。
- 健美日、自定义计划、训练日 A/B、燃脂日与原有动作视频仍可用。
## 刚改文件路径
- `www/index.html`（全局禁选 CSS + selectstart/contextmenu 守卫 + 版本常量）、`AGENTS.md`、`RULES.md`
- `package.json`、`package-lock.json`、`android/app/build.gradle`、`version.json`、`README.md`、`STATE.md`
## 遗留问题
- 天梯肩胛下沉仍缺示范视频，详情页保持预留位。v1.6.1 本地改完未推送，待负责人推送发版并真机逐页长按验收。
## 下一步建议
- 推送 main 触发 Actions 发布 v1.6.1，手机检查更新；验收各页长按不弹菜单、输入框长按选字粘贴正常；同步云盘速查卡版本号。
