# 飞船 DSH Market · 前端

[在线网站](https://dsh-market.feichuan.ltd) · [仓库首页](https://github.com/lizhengyi3003/dsh-market-frontend) · [开发说明](https://github.com/lizhengyi3003/dsh-market-frontend/blob/main/README.md)

当前实现：市场前台展示公开目录、来源和更新时间；同步、缓存、用户权限与审计位于独立的 `/admin/*` 管理后台。页面按权限显示功能，后端逐请求授权。用户注册需要 Go 通用行为验证、邮箱验证码和密码；管理员使用个人账号、密码与邮箱验证码登录。

AI 助手先登录再使用；Enter 发送，Ctrl+Enter 换行。联网搜索和 Fast 为独立开关，思考深度有四档。每条成功回答固定展示「内容由AI 生成,请仔细甄别」。未登录弹窗左上角可取消并回到市场。

服务发件身份：`dsh-market@feichuan.ltd`。SendPulse 负责发送，Cloudflare Email Routing 负责经过验证的收件转发；两者分别配置。暂未实施消息推送。

- [架构与代码规范](Architecture)
- [运行、验证与更新](Operations)
- [安全策略](https://github.com/lizhengyi3003/dsh-market-frontend/blob/main/SECURITY.md)
- [AGPL-3.0-only 许可证](https://github.com/lizhengyi3003/dsh-market-frontend/blob/main/LICENSE)

Wiki 的可审查源文件保存在本仓库 `docs/wiki`，变更应与代码一起更新。

本轮代码、安全、响应式布局和部署复核：[审查记录](https://github.com/lizhengyi3003/dsh-market-frontend/blob/main/docs/AUDIT.md)。
