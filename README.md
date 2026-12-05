# 飞船 DSH Market · Frontend

[![CI](https://github.com/lizhengyi3003/dsh-market-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/lizhengyi3003/dsh-market-frontend/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

Vue 3 + TypeScript 的 DSH 插件市场。支持真实本地目录的搜索、标签、来源、排序、分页、插件详情与比较，以及同步状态、已验证缓存和带工具依据的 AI 推荐。

[访问网站](https://dsh-market.feichuan.ltd) · [后端与部署文档](https://github.com/lizhengyi3003/dsh-market-backend) · [DSH 索引](https://dsh-market.feichuan.ltd/marketplace.json)

## 启动

Node.js 24.19.0、pnpm 12.15.0。具体依赖由锁文件固定。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 http://127.0.0.1:4300 ，Vite 将 `/api`、`/npm` 和 `/marketplace.json` 代理到 http://127.0.0.1:4311 。先按后端 README 运行数据库、API 和 Worker。后端 `PUBLIC_URL` 设置为前端实际 origin。完整生产环境通过后端仓库的 Compose 管理，前端独立构建和发布镜像。

## 页面与结构

| 页面           | 功能                                                 |
| -------------- | ---------------------------------------------------- |
| `/`            | 搜索、标签、来源、排序、分页与 2–4 款插件比较        |
| `/plugins/:id` | 版本、结构化来源、兼容状态、安装命令和管理员缓存入口 |
| `/account`     | 邮箱验证码注册、登录与退出                           |
| `/compare`     | 真实目录条目的并排比较                               |
| `/sync`        | 来源、同步入口、任务历史、恢复和快照依据             |
| `/cache`       | 文件完整性、下载状态、命中、续传与清理               |
| `/assistant`   | 自然语言推荐与真实本地工具参数/结果                  |
| `/guide`       | DSH 0.2.2-rc.5 接入步骤与 format 1 索引              |
| `/admin`       | HttpOnly 会话登录与来源管理                          |

`src/api` 为 HTTP 边界、类型与生成的 OpenAPI 声明；`src/views` 为路由页面；`components` 为复用组件；Pinia 保存界面会话状态，TanStack Query 管理服务器请求。管理员密码不进入 localStorage。上游文本与模型结果通过 Vue 文本插值展示，不执行 HTML。

检索条件保存在 URL，加载、空结果、错误、未登录和 404 有明确状态。支持键盘焦点、跳转主内容、窄屏导航和减少动态效果偏好。同步页采用真实状态轮询。

AI 助手支持自由话题，不设每日或每小时提问配额；每次提交仍是独立任务。普通问题直接回答，插件查询按需调用三个只读目录工具。输入区有「联网搜索」和「Fast」开关，以及轻度、标准、深度、极深四档思考选择；选项随任务提交并保存。联网结果显示可点击的公开网页来源及原生搜索记录；Fast 请求优先档位，提供方回落标准档时如实提示。发送被接受后清空编辑框，已提交问题保留在气泡中；提交失败保留草稿。

每条成功回答下方固定显示小号灰底白字圆角标签「内容由AI 生成,请仔细甄别」，随后显示模型、时间和本次思考选项。提示由界面提供，不依赖模型生成。

## 测试与接口契约

```sh
pnpm lint
pnpm format:check
pnpm test
pnpm build
# 首次 Linux 浏览器测试需要 pnpm exec playwright install --with-deps chromium
pnpm test:e2e
```

本机 Edge 执行桌面/手机尺寸浏览器验收。`E2E_BASE_URL` 可指定部署地址；管理员流程需要通过环境变量 `E2E_ADMIN_PASSWORD` 传入私有密码。失败报告和 trace 被忽略，避免输入字段中的敏感信息进入仓库。

`src/api/schema.d.ts` 从后端 OpenAPI 生成。相邻后端目录存在时运行 `pnpm api:generate`，提交契约更新并检查兼容性。前端独立安装和构建不依赖后端源码。

## 发布与许可证

GitHub Actions 完成检查后构建不带密钥的 Nginx 镜像，推送 GHCR 的完整提交 SHA 标签，再调用服务器受限发布脚本只更新 web 服务。API 和 Worker 由后端仓库发布。服务器以明确前后端镜像版本组成一次部署，恢复步骤见后端运维文档。

Google TypeScript 风格原则与仓库格式化规则见 [CONTRIBUTING](CONTRIBUTING.md)。原创代码采用 AGPL-3.0-only，第三方依赖保留各自许可证。项目使用 Codex/AI 辅助实现和验证；展示数据与工具结果来自真实后端。
