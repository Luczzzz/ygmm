# 阳光沐苗 · 三端演示

面向 [#91](https://github.com/Luczzzz/ygmm/issues/91) 的虚构数据演示：县局维护档案、核查预警并下发清单，所负责人分配和审核，民警通过 H5 签收、反馈及退回重提，大屏按同一批办理记录更新脱敏指标。**仅限演示和测试，禁止录入真实未成年人、电话、住址或实际业务记录。**

## 当前交付栈

- 后端：Java 17、RuoYi-Vue **3.9.3** / Spring Boot **4.1.2**，真实若依账号、BCrypt、JWT 与 Redis 会话。
- 管理端：RuoYi-Vue3 3.9.3、Vue 3、Element Plus；H5：独立 Vue 3 / Vant 4 应用。
- 数据与入口：MySQL **8.4.3**、Redis **7.4.1**、Nginx **1.27.3**，Docker Compose 同源 HTTPS。
- 大屏：保留蓝色原型与四专题，使用本地 ECharts 5.5.0、Leaflet 1.9.4 和虚构片区 SVG，无外部地图瓦片/CDN 请求。

实际业务服务在 `backend/`，前端在 `admin/`、`h5/` 和 `web/screen.*`。根目录 `server.py`、`*_service.py` 与旧 Python 页面保留为 **legacy 历史基线，不是当前部署路径**；历史说明仍可查阅 [local-demo.md](docs/local-demo.md)。

## 快速启动：本机 HTTPS

先决条件：Linux/macOS shell、Docker Engine + Compose v2、JDK **17**、Maven **3.9+**、Node **22.12+（22.x）或 24+**、npm、OpenSSL 和 curl。构建需要可用的镜像仓库、Maven/npm 包来源及足够缓存空间；建议至少 4 GB 可用内存。

在仓库根目录执行：

```sh
scripts/demo-setup.sh       # 创建未跟踪的 .env 和本机自签 TLS 证书
scripts/demo-build.sh       # 构建真实 jar、两个 dist 和容器镜像
# 可选：复用本机 Maven 仓库（目录需存在、可写）
# MAVEN_REPO=/path/to/maven-cache scripts/demo-build.sh
docker compose up -d --wait --wait-timeout 240
docker compose ps
curl --fail --show-error --cacert .local-demo/tls/localhost.crt \
  https://localhost:18443/api/health
```

| 入口 | 地址 |
| --- | --- |
| 管理端 | https://localhost:18443/admin/ |
| 手机 H5 | https://localhost:18443/h5/ |
| 只读大屏 | https://localhost:18443/screen/ |
| 来源声明 | https://localhost:18443/notices/THIRD_PARTY_NOTICES.md |

默认只发布宿主机 `127.0.0.1:18443`；MySQL、Redis 和后端 8080 不发布宿主机端口。自签证书仅用于本机，浏览器需核对并信任该证书或设置本地例外；不要全局关闭 TLS 校验。初始化、网络、日志、证书续期和配置细节见 [部署运行手册](docs/deployment.md)。

```sh
docker compose down                          # 停止，保留数据库
scripts/demo-reset.sh --confirm-fictional-data # 删除此演示卷内全部业务历史并重新初始化
```

reset 保留 `.env`、TLS、镜像和旧 Python 数据库；重置后关闭旧会话、清空站点存储并重登。不要对共享或真实数据环境执行。

## 演示账号与六个 H5 页面

全新虚构种子密码均为 **`Demo123!`**，不得用于共享/生产环境。上游 `admin/ry` 已停用。跨角色使用独立浏览器 profile 或 Playwright context，不能依靠普通标签页隔离身份。

| 账号 | 角色与范围 |
| --- | --- |
| sysadmin | 普通授权系统管理员；部门、账号、角色、字典与审计，不自动拥有业务数据权限 |
| county | 县局业务管理员；全县业务、下发清单、直派任务审核 |
| station | 城关所负责人；本所到所任务分配、转派、审核；直派任务只读 |
| officer | 城关责任民警；本人任务及授权关联档案 |
| officer3 | 城关同所民警；初始空清单、可作为分配/转派对象 |
| officer2 | 西屏责任民警；本人任务，用于跨所权限核对 |
| screen | 大屏只读账号；脱敏展示，无业务办理权限 |

首次初始化有两份虚构档案，无预警、任务或已审核走访。H5 只设六个页面：

| 页面 | 路径 |
| --- | --- |
| 登录 | `/h5/login` |
| 工作首页 | `/h5/` |
| 工作清单 | `/h5/tasks` |
| 任务详情 | `/h5/tasks/:id` |
| 处置反馈 | `/h5/tasks/:id/feedback` |
| 个人中心（密码修改、退出） | `/h5/profile` |

## 主流程与统计规则

1. county 在档案关联多个专题/分类；手工登记或固定 XLSX 模板导入预警，核查为有效、重复或无效。只有有效预警可下发；每条预警只有一条主处置任务。
2. 将两条有效预警下发到同一派出所，station 分配给 officer / officer3；另从档案直接下发一次走访。
3. 民警签收并填写处置时间、方式、结果、具体反馈、是否后续跟进五项，不要求定位或照片。提交仅进入待审核，不增加处置量。
4. station 对两条到所任务一条通过、一条写原因退回：清单完成率 50%。退回项补充重提后再通过，保留两版反馈和意见，完成率 100%。直派走访由 county 审核。
5. screen 每 30 秒刷新：有效预警 2、已处置 0→1→2、待处置 2→1→0；走访审核后只增加走访 1，不增加预警。年度处置率与含往年积压的待处置分开，流水为最近 24 小时，滚动预警为 60 分钟；数字可下钻同口径脱敏明细。

这些是操作步骤与预期，**不是通过声明**。接口、状态与实现以 [backend/README.md](backend/README.md) 为当前契约；任务、预警和大屏专题说明分别见 [task-service.md](docs/task-service.md)、[alert-service.md](docs/alert-service.md)、[screen-service.md](docs/screen-service.md)。

## 验收证据与交付边界

- [浏览器验收说明](tests/browser/README.md)：真实 Java/MySQL/Redis/HTTPS 环境，[A–D 主流程源](tests/browser/10-main-flow.spec.mjs)、[E–H 源](tests/browser/20-additional-scenarios.spec.mjs) 与 [大屏补充](tests/browser/30-screen-resilience.spec.mjs)；每个角色独立会话，不 mock 业务响应。
- **最终单次验收：15/15 通过，5.5 分钟，无跳过或重试。** 从清空的虚构数据卷运行，包含 A–H、系统管理、账号生命周期、权限/审计及回归。见 [最终报告](tests/browser/evidence/final/acceptance.md)、[Playwright JSON](tests/browser/evidence/final/playwright.json) 和 [证据索引](tests/browser/evidence/README.md)。
- [首次 RED 报告](tests/browser/evidence/initial-red.md) / [JSON](tests/browser/evidence/initial-red.json)：保留早期入口连接被拒绝记录，不是业务通过记录。
- 后续执行会生成 `tests/browser/artifacts/acceptance.md`、`acceptance.json`、`results.json`、HTML 报告与截图/trace（该目录不入 Git，需由验收执行者另行保存）。以已报告的实际执行结果为准，失败、跳过、中断或未执行不能算通过；打包脚本的 `-DskipTests` 也不代表测试通过。

当前交付方式是**本机隔离虚构数据栈**，不是生产部署。**没有部署云端；云部署及复验等待另行授权**，不能因本地验收通过而声称已上线。第三方框架、离线大屏库、镜像及待核实的原型授权见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
