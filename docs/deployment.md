# 本机 HTTPS / Compose 交付运行手册

用于 #97 / #91 的**隔离虚构数据演示**。禁止录入真实未成年人、住址、联系电话或实际业务记录。没有进行云服务器部署，没有获得云部署授权。当前交付使用实际 Java 17 / RuoYi-Vue 3.9.3 / Spring Boot 4.1.2 jar、Vue3 管理端、Vant H5、原型静态大屏、MySQL 8 和 Redis。Python/SQLite 旧基线仅归档于 [local-demo.md](local-demo.md)，不参与本部署。

## 交付文件和服务边界

- `compose.yaml`：项目名 `ygmm-demo`，MySQL 8.4.3、Redis 7.4.1、Java17 后端和 Nginx 1.27.3。只发布 `127.0.0.1:18443:443`；MySQL/Redis/8080 没有宿主机发布端口。`data` 网络为 `internal: true`，MySQL/Redis 仅连接该内部网络；`app` 为 bridge 网络以支持本机 HTTPS 发布，Nginx 仅在 app，后端连接 app 与 data。不能将 app 改为 internal 后仍假定宿主机端口可达。
- `deploy/backend.Dockerfile`：复制真实 `backend/ruoyi-admin/target/ruoyi-admin.jar` 到 Java17 运行时，以非 root 用户启动 8080；不是 Python 代理。
- `deploy/nginx.Dockerfile`：复制 `admin/dist`、`h5/dist`、`web/screen.*`、`web/screen-map.svg`、`web/vendor/`（含适用声明）与许可文件，不在容器启动时下载前端依赖。
- `deploy/nginx.conf`：同源 `/admin/`、`/h5/`、`/screen/` 与 `/api/`；管理端/H5 使用 history fallback。API 去除 `/api/` 前缀后转发 Java 根路由。大屏资源 `/assets/screen.js`、`/assets/screen.css`、`/assets/vendor/` 保留；当前静态大屏没有 history 路由，`/screen/` 刷新返回 index，未知子路径返回 404。
- `.env` 与 `.local-demo/tls` 均不提交、不进入镜像。固定镜像标签便于复现；尚未按镜像 digest 锁定，首次构建仍需 Docker 镜像及 Maven/npm 包来源可用。

## 先决条件与构建

Linux/macOS shell、Docker Engine + Compose v2 或更新、JDK17 / Maven3.9+、Node **22.12+（22.x）或 24+** / npm、OpenSSL、curl。预留至少 4 GB 可用内存和构建缓存空间。检查版本；构建要求当前 backend/admin/h5 源码与锁文件，不适用于只有 Python 的旧提交。构建脚本执行相同 Node 门槛检查，Node 22.0–22.11 或 23 不满足该交付要求。

```sh
docker compose version
java -version
mvn -version
node --version
npm --version
openssl version
scripts/demo-setup.sh
scripts/demo-build.sh
```

构建脚本执行 `mvn --batch-mode -f backend/pom.xml -DskipTests package`，然后 `admin: npm ci && npm run build:prod -- --base=/admin/`、`h5: npm ci && npm run build`，最后构建两份镜像。`-DskipTests` 是这个打包命令的行为，**不代表执行过测试，也不禁止单独运行测试/浏览器验收**。使用已准备的 Maven 缓存可执行 `MAVEN_REPO=/tmp/ygmm-m2-cache scripts/demo-build.sh`（目录需实际存在、可写）。有锁文件的 npm ci 使用各自 package-lock，不混用旧原型依赖。

不要把其他主机的既有 jar/dist 当作当前提交构建证据。构建日志、提交 ID 和依赖版本要随实际验收记录保存。基础镜像拉取/依赖下载失败属于构建阻塞，不能标为已交付运行环境。

## 本地证书、启动与健康查询

setup 首次生成随机 MySQL root/业务密码、Redis 密码和 TOKEN_SECRET；再次执行保留原值。自签证书有效 30 天，SAN 包含 localhost 和 127.0.0.1，**不是公网可信证书或生产 TLS 方案**。仅用于本机，不配置 HTTP 公开入口。

```sh
docker compose up -d --wait --wait-timeout 240
docker compose ps
curl --fail --show-error --cacert .local-demo/tls/localhost.crt https://localhost:18443/api/health
```

后端约定 `/health` 无需登录，Nginx 外部路径为 `/api/health`，预期 HTTP 200 JSON `{ok:true,environment:"演示环境",code:200}`。Nginx 容器健康检查通过 HTTPS 请求该端点；MySQL 执行真实 `SELECT 1`，Redis 执行认证 PING。Java 服务的 started 状态不等于业务验收通过。端口修改：编辑 `.env` 的 `YGMM_HTTPS_PORT`，重建容器并同步更改文档/浏览器测试 URL。

浏览器第一次访问自签证书会提示不受信任。仅在这个本机演示配置中导入 `.local-demo/tls/localhost.crt` 并确认 SHA256 指纹，或允许该本地例外；不得全局关闭 TLS 校验。自动化隔离 browser context 可设 `ignoreHTTPSErrors: true`，需在证据中记录。续期先停止 Nginx，移走旧证书和私钥后重新运行 setup，再重新启动；不要只删除证书或只删除私钥。

统一入口：

| 用途 | 本机 URL |
| --- | --- |
| 管理端 | https://localhost:18443/admin/ |
| H5 | https://localhost:18443/h5/ |
| 大屏 | https://localhost:18443/screen/ |
| 健康查询 | https://localhost:18443/api/health |
| 随包来源声明 | https://localhost:18443/notices/THIRD_PARTY_NOTICES.md |

## 数据初始化、停止、重置

MySQL 首次创建空数据卷时按选中数据库 `ygmm` 执行：`backend/sql/ry_20261117.sql` → `backend/sql/quartz.sql` → `backend/sql/ygmm.sql`。这些 SQL 挂载只读，无硬编码 USE 其他库。Docker 的 initdb 只在**空卷首次启动**执行：修改 SQL 后简单 restart 不会重放。初始化失败须查看 MySQL 日志，修复后重置演示卷，不能把半初始化库当作成功。

后端通过 `YGMM_DB_URL/USER/PASSWORD`、`SPRING_DATA_REDIS_HOST/PORT/PASSWORD`、`TOKEN_SECRET` 覆盖配置；druid 为默认 profile。Redis 关闭 AOF，未挂载持久化卷，不保证容器重建后的会话/缓存保留；完整重置通过下方脚本重建 Redis 容器。MySQL 数据持久化在项目的 mysql-data 卷。

```sh
# 停止但保留数据库与镜像
docker compose down
# 查看最近日志（日志不应公开分享令牌或秘密）
docker compose logs --tail=100 backend mysql nginx
# 删除此演示项目数据库并用SQL恢复全新虚构种子，再启动
scripts/demo-reset.sh --confirm-fictional-data
```

reset 是破坏性命令：清除该 Compose 项目的全部档案变更、预警、任务、导入、审计和登录状态；不连接外部数据库，不触碰 Python SQLite。保留 .env/TLS 文件/镜像。执行前关闭浏览器会话；执行后清空各角色站点存储并重登。不要修改 Compose 项目名再执行 reset，否则会创建另一套卷。

不备份真实数据，也不支持将该初始化 SQL 当作生产迁移工具。若修改 .env 密码但保留旧卷，MySQL 用户密码不会自动更新，应恢复原密码或确认只含虚构数据后 reset。

## 浏览器验收安排和真实状态

全新数据库的种子账号及角色范围见 [根 README](../README.md#演示账号与六个-h5-页面)：sysadmin、county、station、officer、officer2、officer3、screen，密码 `Demo123!`。上游 admin/ry 已停用。使用不同浏览器 profile 或 Playwright 独立 context 隔离登录，同一浏览器普通标签会共享状态。初始 officer3 无任务；officer/officer3 同所，officer2 在另所，适合越权与转派场景。当前 `backend/sql/ygmm.sql` 提供两份虚构档案 p-1001 / p-1002，初始无预警、任务、已审核走访；执行时仍应核对页面初始状态。

当前 API 及状态以 [backend/README.md](../backend/README.md) 为准。主流程源为 [`10-main-flow.spec.mjs`](../tests/browser/10-main-flow.spec.mjs)，E–H 为 [`20-additional-scenarios.spec.mjs`](../tests/browser/20-additional-scenarios.spec.mjs)，大屏补充为 [`30-screen-resilience.spec.mjs`](../tests/browser/30-screen-resilience.spec.mjs)。旧 local-demo 的 A–H 表仅保留 Python 历史状态，不能替代当前 Java 验收。

验收准备与运行（必须使用专用全新虚构卷，不与他人共享）：

```sh
scripts/demo-reset.sh --confirm-fictional-data
npm ci
# 未安装测试浏览器时：npx playwright install chromium
export ACCEPTANCE_BASE_URL=https://localhost:18443
# 可选：指向实际存在的本机 Chromium
# export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium
npm run acceptance
npm run acceptance:report
```

以 [tests/browser/README.md](../tests/browser/README.md) 为完整运行约定。测试会修改虚构数据，A–D 必须连续执行；重复运行前重置，不能对共享或真实数据环境执行。自签 HTTPS 在测试隔离 context 中放行，并不关闭系统 TLS 校验。报告目录 `tests/browser/artifacts/` 不入 Git，包含 acceptance.md/json、results.json、HTML、截图和 trace；最终报告需另行保存，下一轮可能覆盖。

验收观察重点：

1. 记录代码提交、构建日志、镜像、证书指纹、环境版本与健康结果，核对三端演示标识和直接路径/刷新。
2. A–D 连贯执行：两条有效预警到同一所分配，另一直派走访；部分通过/退回 50%→重提办结100%；大屏已处置0→1→2、待处置2→1→0；走访仅增加1。
3. E–H 核对一人多专题去重与 XLSX 报告、越权拒绝、自审限制、转派失权、真实等待截止后的逾期与按时首次提交，以及跨年待处置口径。
4. 六个 H5 页面、移动视口/实机覆盖范围、五项必填、无定位、空清单、退出、四专题、30秒刷新、24小时流水/60分钟滚动预警和暂无记录/暂未接入/更新失败逐项记录。桌面 Chromium 手机视口不等于实机验证。

### 当前结果与边界

交付/集成已报告本机 HTTPS 栈启动、`/api/health` 返回 HTTP 200；这只证明当前入口和健康检查可用，不等于业务验收通过。A–H 与跨端补充的首轮浏览器执行仍在进行，最终通过/失败以验收执行者保存的实际报告为准，本文不预填全部通过。

仓库中的 [initial-red.md](../tests/browser/evidence/initial-red.md) / [JSON](../tests/browser/evidence/initial-red.json) 记录的是早期栈未启动时连接被拒绝的真实结果，既不能当当前健康状态，也不是业务通过证据。构建、健康查询、自动化发现测试、私有冒烟与最终统一入口 A–H 各自范围不同，不可相互替代。

**云端没有部署，也未获得授权；上云和复验等待另行授权。本机隔离交付不承诺生产可用。** 本手册不以文档完成代替 #91 / #97 的业务验收，也不替代真实数据安全、备份、高可用、外部访问控制或依赖/原型授权审查。失败、阻塞、跳过、中断与未执行项须原样保留，只有已报告的实际通过才计入通过。
