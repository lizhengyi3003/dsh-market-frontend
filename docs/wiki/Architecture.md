# 架构与代码规范

前后端为相邻目录下的两个独立 Git 仓库。前端 Vue 3 + TypeScript + Pinia + TanStack Query；后端 NestJS + Fastify + Prisma + PostgreSQL，Worker 使用 pg-boss。Docker 管理独立 web、API、Worker、数据库与 Cloudflare Tunnel。

代码采用 Google TypeScript 风格原则及仓库 ESLint/Prettier 规则。路由页组织业务交互，共享组件处理复用行为，API 客户端负责网络边界，服务端控制器严格验证未知输入，服务类负责事务和权限。不要在 UI 中拼接 HTML 或执行模型提供的代码。

共享 HTTP 客户端只为非空字符串请求体默认设置 JSON 类型，保留调用方明确指定的请求头，并让 FormData 自行生成 multipart 边界。退出、任务恢复与删除等无请求体操作不声明 JSON，避免被服务端严格解析器拒绝。请求头、空请求体与 JSON/表单内容均通过真实本地 HTTP 传输回归测试。

管理员与普通账号的密码表单先展示邮箱地址，再展示密码；注册和重置密码也将密码字段放在邮箱之后。`PasswordInput` 复用统一标签、自动填充规则和全局眼睛按钮，可切换明文显示并提供可访问名称。

前端全局样式由 `style.css` 聚合 `styles/foundation.css`、`layout.css`、`shared.css`、`pages.css`、`responsive.css`，按基础、布局、共享元素、业务页面与响应式职责组织，`components.css` 管理共享控件外观，`motion.css` 管理时长、曲线、状态和动画。测量高度的展开动画由 `motion.ts` 统一实现；组件不写局部样式。减少动态效果设置同时覆盖 CSS 和程序动画。

市场筛选、排序和分页通过路由查询参数同步到 URL；同一路径下更新查询参数时保留当前滚动位置，切换页面时回到顶部，浏览器前进或后退时恢复保存的位置。

侧栏账号区复用 `SidebarAccount` 组件，账号身份与退出管理会话分别呈现。长邮箱保留完整标题并省略超出宽度的部分；退出失败显示错误并保留当前会话，侧栏仅导航区滚动，账号区固定；960px 及以下使用带焦点约束、Esc 关闭和背景滚动锁的抽屉。

管理概览由独立 `AdminOverview` 路由页与 `useAdminOverview` 查询组织，使用受保护的汇总接口，每 30 秒更新。数字来自全量聚合，最近记录采用有界字段白名单。查询缓存绑定账号与权限，权限不足的区块不显示；首次加载失败提供重试，刷新失败保留并明确标识旧数据，管理会话过期则重新登录。指标卡复用 `OverviewMetric`，使用现有全局样式与动效入口。

市场前台仅读取公开目录摘要，管理功能使用独立 `/admin/*` 路由、布局和 API。前端按会话权限构建导航与路由；同步、缓存、用户和审计数据仍由后端逐请求校验，不以隐藏按钮作为安全边界。

Go 验证码只通过 API 代理，答案坐标不暴露给浏览器。行为验证证明绑定 IP，5 分钟有效且一次消费。邮件验证码用途隔离，10 分钟有效，最多五次验证失败。密码使用随机盐 scrypt。密码重置撤销已有用户会话。模型子进程无法获得数据库凭据或管理工具。

[后端完整设计](https://github.com/lizhengyi3003/dsh-market-backend/blob/main/docs/ARCHITECTURE.md) · [本仓库贡献规范](https://github.com/lizhengyi3003/dsh-market-frontend/blob/main/CONTRIBUTING.md)
