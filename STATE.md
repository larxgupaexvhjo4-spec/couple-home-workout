## 已跑通功能
- 版本 `v1.8.1` / `versionCode 11`（本地完成，未推送）。
- 用户确认移除：身体数据整个模块（页面/入口/趋势/身体档案徽章/备份字段）与训练分享图，徽章 21→20 枚；旧备份含 bodyRecords 导入时忽略不报错。**勿再加回。**
- 修复动作库滚动：进详情前存 libraryScrollY，退出恢复原位置；搜索词保留并同步输入框。日历/训练详情返回走 savedScrollY 原逻辑无此问题。
- 其余 v1.8.0 功能不变：超负荷建议、热身拉伸、提醒横幅、周计划、今日推荐、动作库搜索；长按禁选铁律未弱化。
## 刚改文件路径
- `www/index.html`、`SPEC.md`、`STATE.md`、`AGENTS.md`、`README.md`
- `package.json`、`package-lock.json`、`android/app/build.gradle`、`version.json`
## 遗留问题
- 天梯肩胛下沉仍缺示范视频；动作库滚动恢复待真机验收。
## 下一步建议
- 推送 main 发布 v1.8.1，真机验收后同步云盘速查卡版本号。
