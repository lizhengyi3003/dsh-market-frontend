# 飞船 DSH Market · Frontend

[![CI](https://github.com/lizhengyi3003/dsh-market-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/lizhengyi3003/dsh-market-frontend/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

Vue 3 + TypeScript 的 DSH 插件市场。支持真实本地目录的搜索、标签、来源、排序、分页、插件详情与比较，以及同步状态、已验证缓存和带工具依据的 AI 推荐。

[访问网站](https://dsh-market.feichuan.ltd) · [后端与部署文档](https://github.com/lizhengyi3003/dsh-market-backend) · [DSH 索引](https://dsh-market.feichuan.ltd/marketplace.json)

## 启动

Node.js 24.23.0、pnpm 12.15.0。具体依赖由锁文件固定。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 http://127.0.0.1:4300 ，Vite 将 `/api`、`/npm` 和 `/marketplace.json` 代理到 http://127.0.0.1:4311 。先按后端 README 运行数据库、API 和 Worker。后端 `PUBLIC_URL` 设置为前端实际 origin。生产 API、数据库与后台任务由后端仓库的 Compose 管理，前端由 Cloudflare Worker 提供。

## 页面与结构

| 页面             | 功能                                           |
| ---------------- | ---------------------------------------------- |
| `/`              | 搜索、标签、来源、排序、分页与 2–4 款插件比较  |
| `/plugins/:id`   | 版本、结构化公开来源、兼容状态与安装命令       |
| `/account`       | 行为验证码、邮箱验证、密码注册/登录/重置与退出 |
| `/compare`       | 真实目录条目的并排比较                         |
| `/status`        | 面向访客的目录规模、最近更新时间与公开来源     |
| `/assistant`     | 登录后使用自然语言推荐与真实本地工具参数/结果  |
| `/guide`         | DSH 0.2.2-rc.5 接入步骤与 format 1 索引        |
| `/admin/login`   | 管理员账号登录                                 |
| `/admin`         | 全量统计、待处理提示、来源/同步/缓存及近期操作 |
| `/admin/users`   | 账号角色与权限集合                             |
| `/admin/sources` | 来源配置                                       |
| `/admin/sync`    | 同步任务、诊断与恢复                           |
| `/admin/cache`   | 缓存任务、容量、校验和清理                     |
| `/admin/audit`   | 管理操作审计                                   |

`src/composables` 组织侧栏抽屉、剪贴板与权限绑定查询；`AdminLogin`、`AdminUsers`、`AdminSources` 各自负责单一管理页面。`src/api` 为 HTTP 边界、类型与生成的 OpenAPI 声明；`src/views` 为路由页面；`components` 为复用组件；Pinia 保存界面会话状态，TanStack Query 管理服务器请求。市场前台和管理后台共享基础设计系统，但使用不同导航、路由与数据查询。管理会话只在后台显示；管理员密码不进入 localStorage。上游文本与模型结果通过 Vue 文本插值展示，不执行 HTML。

市场路由仅展示公开目录白名单、简要来源和更新时间。任务恢复、同步诊断、用户管理、缓存管理与审计记录仅在 `/admin/*` 工作区提供；后台路由依权限显示，后端仍逐请求授权。管理员使用个人邮箱、密码和邮箱验证码登录；首位管理员由服务器端初始化命令创建，网站不提供公开提权入口。旧 `/sync`、`/cache` 页面地址分别回到公开状态页和市场首页，旧版无前缀管理 API 已删除并返回 404。

用户注册先通过通用 Go 滑块验证码，再获取邮箱验证码并设置至少 12 位密码；之后使用密码登录。找回密码同样使用通用验证码和邮箱验证码。验证码图片及验证请求只经过 DSH API 代理，浏览器看不到 Go 服务的答案坐标；验证码证明绑定客户端 IP 并一次有效。全站样式集中于全局 CSS 文件，页面和可复用组件使用统一 class；所有动画与过渡集中在 `src/motion.css`，并遵循系统的减少动态效果偏好。

管理员、账户登录、注册和密码重置均先填写邮箱再填写密码；密码字段使用可复用的 `PasswordInput`，可通过眼睛按钮临时切换明文显示。

960px 及以下使用抽屉导航，桌面侧栏仅滚动导航区并固定账号操作。抽屉支持 Esc、键盘焦点约束、焦点恢复和背景滚动锁；长邮箱省略显示并保留完整标题。

全局样式入口按 `style.css`、`components.css`、`motion.css` 的固定顺序加载，分别聚合 `styles/` 下分类样式、管理共享控件外观和动效。`pnpm check:architecture` 阻止组件局部样式、内联静态样式及分散动画定义。需要元素测量的展开动画放在 `motion.ts`，读取全局 CSS 时长与曲线；新增页面复用这些入口，不新增组件局部样式或独立动画参数。助手未登录弹窗左上角提供取消按钮；编辑器 Enter 发送，Ctrl+Enter 换行，输入法组合期间不会误发送。

检索条件保存在 URL，同一市场页内切换筛选、排序或分页会保留当前滚动位置；切换页面时回到顶部，浏览器前进或后退恢复原位置。加载、空结果、错误、未登录和 404 有明确状态。支持键盘焦点、跳转主内容、窄屏导航和减少动态效果偏好。同步页采用真实状态轮询。

AI 助手支持自由话题，不设每日或每小时提问配额；每次提交仍是独立任务。普通问题直接回答，插件查询按需调用三个只读目录工具。输入区有「联网搜索」和「Fast」开关，以及轻度、标准、深度、极深四档思考选择；选项随任务提交并保存。联网结果显示可点击的公开网页来源及原生搜索记录；Fast 请求优先档位，提供方回落标准档时如实提示。发送被接受后清空编辑框，已提交问题保留在气泡中；提交失败保留草稿。

每条成功回答下方固定显示小号灰底白字圆角标签「内容由AI 生成,请仔细甄别」，随后显示模型、时间和本次思考选项。提示由界面提供，不依赖模型生成。

## 测试与接口契约

```sh
pnpm lint
pnpm check:architecture
pnpm format:check
pnpm test
pnpm build
# 首次 Linux 浏览器测试需要 pnpm exec playwright install --with-deps chromium
pnpm test:e2e
# 仅使用受控 API 响应的 UI 回归，CI 自动执行
pnpm test:e2e:isolated
```

本机 Edge 执行桌面/手机尺寸浏览器验收。`E2E_BASE_URL` 可指定部署地址。管理员 UI 的浏览器用例使用测试专用凭据并拦截认证 API；线上管理员邮箱验证码通过集成环境单独验收，不把真实验证码保存到测试报告。失败报告和 trace 被忽略，避免敏感表单内容进入仓库。

`src/api/schema.d.ts` 从后端 OpenAPI 生成。相邻后端目录存在时运行 `pnpm api:generate`，提交契约更新并检查兼容性。前端独立安装和构建不依赖后端源码。

## 发布与许可证

仅推送到 `main` 且检查通过后，GitHub Actions 才使用 `production` 环境的 `DSH_MARKET_WORKER_API_TOKEN` 发布 `dsh-market-frontend`。预览发布已禁用。PR 只用模拟响应验证发布检查，可在本地运行 `node --test tests/integration/cloudflare-release.test.mjs`。

生产源站的 `CF_ACCESS_CLIENT_ID` 和 `CF_ACCESS_CLIENT_SECRET` 由 Worker 保存。锁定版本的 `cf deploy` 根据 `bindings.secret()` [继承已有绑定](https://developers.cloudflare.com/workers/configuration/multipart-upload-metadata/#inherit-bindings)。请勿从 GitHub 重新注入这两项值。发布前要求最新上传版本承载全部流量，源站地址正确且两项绑定均为 `secret_text`。首次部署、绑定缺失或版本不一致时流程停止，由运维单独确认和处理。发布期间请勿并行修改 Worker。

发布后核对活动版本的提交标签，再匿名检查插件列表、统计、健康、就绪、管理接口的 401 JSON 以及源站的 Access 拒绝页。遇到重定向或安全挑战时检查失败。此时新版本可能已经生效，先核对活动版本和失败路径，再决定是否回退。流程不会自动重发或回滚。 匿名检查会逐项收齐六个接口的结果，每项包含请求及响应体读取的 10 秒超时和 64 KiB 响应体上限。日志仅包含接口代号、HTTP 状态、归一化媒体类型、挑战标记、已知页面特征、1010 错误码以及固定结果类别，不输出响应正文或任意头部。页面特征仅供诊断，不能据此确定拦截原因。任一错误、超时、超限或挑战均令最终检查失败。

Google TypeScript 风格原则与仓库格式化规则见 [CONTRIBUTING](CONTRIBUTING.md)。原创代码采用 AGPL-3.0-only，第三方依赖保留各自许可证。项目使用 Codex/AI 辅助实现和验证；展示数据与工具结果来自真实后端。

## Wiki

[文档导航](docs/wiki/Home.md) · [GitHub Wiki](https://github.com/lizhengyi3003/dsh-market-frontend/wiki)。Wiki 源文件与代码一同版本管理。

完整代码、安全、布局、边缘规则和部署复核记录见 [docs/AUDIT.md](docs/AUDIT.md)。

## 项目维护

[开发与自动化约定](docs/DEVELOPMENT.md) · [项目导航](https://github.com/lizhengyi3003)
