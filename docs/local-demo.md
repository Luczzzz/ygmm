# Python / SQLite 历史演示归档（legacy，非当前部署）

> **本文仅保留迁移前历史记录。当前交付为 Java 17 / RuoYi / MySQL 8 / Redis / Vue 3 / Vant 的本机 HTTPS Compose 栈，启动请使用 [deployment.md](deployment.md) 和 [根 README](../README.md)，不要按本文部署 #91。下文账号、HTTP 端口、表结构、缺口和验收状态只描述旧 Python 基线，不代表当前 Java 实现或当前验收结果。**

历史对应 #97 / #91，代码基线 `ffc3c70`。**仅使用虚构数据，禁止录入真实未成年人、真实联系电话、住址或业务记录。** 本文用于保留已有 Python 演示的可复现入口；当前 Java/Vue/Vant 部署见 [deployment.md](deployment.md)。本基线是单进程 HTTP / SQLite，不能代表 MySQL、Redis、Nginx、HTTPS 或 Docker Compose 已交付。

## 启动、停止、重置

使用 Python 3.10+ 标准库（不需要 pip）；SQLite 由 Python 自带。打开仓库根目录的终端：

```sh
python3 --version
mkdir -p .local-demo
YGMM_DB="$PWD/.local-demo/demo.sqlite3" YGMM_HOST=127.0.0.1 PORT=8000 python3 -B server.py
```

保持前台运行；在原终端按 Ctrl-C 停止。端口冲突时先停止旧实例，或修改 PORT 并相应修改所有链接。不要启动多个实例共用同一数据库。默认 `python3 server.py` 使用 `data/demo.sqlite3`，本手册显式指定单独目录，避免改动旧库。

重置前停止使用该库的全部服务，关闭演示浏览器窗口。以下命令**永久删除该沙箱中的全部数据、密码修改、会话、任务、预警及审计**；仅用于按上面命令创建的虚构演示库，不操作 `data/demo.sqlite3` 或任意外部 YGMM_DB：

```sh
rm -f .local-demo/demo.sqlite3 .local-demo/demo.sqlite3-journal .local-demo/demo.sqlite3-wal .local-demo/demo.sqlite3-shm
YGMM_DB="$PWD/.local-demo/demo.sqlite3" YGMM_HOST=127.0.0.1 PORT=8000 python3 -B server.py
```

首次启动/重置后重新生成 3 个部门、7 个账号、2 份档案和反馈字典；任务、预警、导入批次与审计最初为空。账号密码散列的随机盐及初始化时间会变化，业务种子一致。旧库启动仅幂等补表/补账号，不会恢复被修改的密码或档案。SQLite **仅限单机本地演示**，没有生产迁移、备份、高可用或线上并发能力承诺。

健康查询（无需身份）：

```sh
curl --fail --show-error http://127.0.0.1:8000/api/health
```

预期 HTTP 200，`{"ok": true, "environment": "演示环境"}`。该接口只说明 HTTP 进程响应，不验证数据库、登录或三端业务联动。当前文档提交未执行服务健康查询或浏览器业务验收。

## 入口、角色和隔离会话

| 用户名 | 密码（全新种子） | 入口 | 范围/标识 |
| --- | --- | --- | --- |
| sysadmin | Demo123! | http://127.0.0.1:8000/admin/ | `admin`；系统配置只读列表和审计接口，无任务权限 |
| county | Demo123! | http://127.0.0.1:8000/admin/ | `county-user` / `county`；全县业务、直派审核 |
| station | Demo123! | http://127.0.0.1:8000/admin/ | `station-user` / `station_a`；城关到所分配/转派/审核，直派只读 |
| officer | Demo123! | http://127.0.0.1:8000/h5/ | `officer-user` / `station_a`；本人任务 |
| officer2 | Demo123! | http://127.0.0.1:8000/h5/ | `officer-b-user` / `station_b`；本人任务 |
| officer3 | Demo123! | http://127.0.0.1:8000/h5/ | `officer-peer-user` / `station_a`；初始空清单、转派目标 |
| screen | Demo123! | http://127.0.0.1:8000/screen/ | `screen-user` / `county`；脱敏只读 |

同一浏览器配置内三端共用 `localStorage['ygmm-token']`。普通标签页、同一隐私会话中的多个窗口不能隔离角色。使用浏览器“添加配置”分别创建 county、station、officer、officer3、screen 等配置；或 Chromium 独立用户目录（Linux 示例，替换实际浏览器可执行名）：

```sh
chromium --user-data-dir="$PWD/.local-demo/browser-county" http://127.0.0.1:8000/admin/
chromium --user-data-dir="$PWD/.local-demo/browser-station" http://127.0.0.1:8000/admin/
chromium --user-data-dir="$PWD/.local-demo/browser-officer" http://127.0.0.1:8000/h5/
chromium --user-data-dir="$PWD/.local-demo/browser-officer3" http://127.0.0.1:8000/h5/
chromium --user-data-dir="$PWD/.local-demo/browser-screen" http://127.0.0.1:8000/screen/
```

重新初始化后旧令牌失效，各配置退出/清除站点存储后重新登录。只使用 `127.0.0.1` 这一个主机名，避免 localhost 的另一份存储混淆。H5 任务直达为 `/h5/#task/<任务ID>`，后台为 `/admin/#task/<任务ID>`，刷新及重新登录仍需核对权限。管理/H5 页头页脚、大屏登录及展示提示有演示标识，实际可见效果待浏览器确认。

| 种子档案 | 单位/归属 | 关注 | 全新库大屏预期 |
| --- | --- | --- | --- |
| p-1001 林小禾（虚构） | station_a / officer-user | 防性侵；重点关注 | 全量去重 2、本地 2；防性侵 1 |
| p-1002 周予安（虚构） | station_b / 初始无档案民警 | 防犯罪、其他；一般关注、需走访 | 防犯罪 1、其他 1、防自杀 0 |

WCN 范围种子模拟本地户籍，不对接外部底库。预警、处置、走访与地图初始为 0；大屏默认选择防性侵，查看全部总数先点“全部专题”。地图是本地 SVG 虚构片区，不是实际人员定位。

## A–H 验收清单与证据

**以下均未进行浏览器验收；静态代码证据不是通过记录。** A–D 顺序执行并共用数据；E/G 单独重置，H 在 A–D 后执行。状态仅用“未执行”“阻塞”“通过”“失败”，实际执行需另记日期、提交、浏览器、角色、清单/任务/预警 ID、截图路径、刷新时间与缺陷。不要把直派替代路径算作父规格逐级下发通过。

| 用例 | 详细准备与操作 | 预期观察 | 本基线状态及静态依据 |
| --- | --- | --- | --- |
| A 下发 | 重置；county 在 p-1001 手工登记两条本年且不晚于现在的预警，均核查有效。父规格要求合并下发至 station_a、由 station 分配 officer/officer3；另从档案直派一次 visit。截止时间选未来。 | 预警任务待分配→待签收；走访直接待签收；各民警仅本人任务。 | **阻塞，未浏览器验收**：`alert_service.dispatch` / `web/alerts.js` 仅直派。普通档案任务的到所路径已在 `task_service.mutate_task` / `web/tasks.js` 实现，但不能替代预警入口验收。 |
| B 部分办结 | 依赖 A；两民警各签收、填写五项反馈后提交；station 通过一条，另一条以“请补充虚构联系结果”退回。 | 仅提交时已处置 0；部分通过后同一预警清单 50%，下个 30 秒刷新已处置 1、待处置 1。 | **阻塞，未浏览器验收**：依赖 A。可另记“县局直派替代演示”，由 county 审核，但不得标记父规格 B 通过。 |
| C 重提 | 依赖 B；退回民警查看意见，追加说明重提；station 通过；尝试重复通过及直接修改/删除办结任务。 | 两版反馈对应意见，原办结项不变；完成率 100%，年度有效 2、已处置 2、待处置 0；重复操作不增计。 | **阻塞，未浏览器验收**：依赖 A/B。版本、审核唯一性和受保护状态有代码约束。 |
| D 走访 | county 审核 A 的直派 visit；screen 选择全部专题，等待下一次自动刷新并点击走访/预警数字。 | 走访 1，年度预警仍 2；明细数量/记录一致，不按反馈版本累加。 | **未执行**；`screen_service.projection` 按 visit + completed/completed_at 计数；完整序列仍受 A 阻塞。 |
| E 一人一档 | 独立重置；county 新增一份虚构档案，关联防性侵/其他，每专题演示两个分类；从 CSV 模板导入同名同出生年重复行及一条缺字段行，查看报告。另验证预警 XLSX 模板和重复来源编号。 | 全量仅增 1、两个专题各增 1；重复/错误行有行号原因，原档案不覆盖；预警重试不新增。 | **未执行；档案 Excel 阻塞**：档案仅 CSV，预警已有 XLSX；分类目前全局列表，不是专题关注关系表。 |
| F 权限 | officer3 初始空清单；用其他民警已知任务直达链接访问；screen 尝试任务/预警业务入口及写操作；officer 尝试审核本人待审反馈。前后记录清单和大屏数字。 | 无他人详情、写入被拒、自审不可完成；状态与数字不变；业务 GET 可能写访问审计，不能据此说所有表无变化。 | **未执行**；服务端 scope、审核身份和只读方法校验有代码证据；种子无双角色本人审核账号，需区分无按钮与服务端拒绝证据。 |
| G 转派逾期 | 独立重置；从 p-1001 到所下发 education（避免污染走访数），station 分配 officer，再填原因转派 officer3；截止时间设未来数分钟，实际等过截止后签收反馈。另建任务在截止前提交，截止后审核。 | 原民警失去任务访问/办理；单位和交接历史保留；逾期仍可提交且标记保留；按时首次提交等待审核不逾期。 | **未执行**；普通档案到所/转派代码已集成，旧 T02 文档的“未实现”仅指原切片；不得修改系统时间或直接改库充当浏览器验收。 |
| H 跨年 | 在 A–D 数据基础，county 加入一条往年 12 月发生的有效且未处置预警，再加本年重复和无效各一条；重复关联同档案原有效预警，无效写明虚构原因。 | 待处置 +1；本年有效、已处置、处置率不变；重复/无效不进地图流水。往年记录不在最近 24 小时。 | **未执行**；`screen_service.ScreenQuery/projection` 和 `alert_service.list_alerts` 使用北京时间年度及跨年待处置口径。 |

直派替代演示如需先行：同一批两条有效预警直派 officer / officer3；county 部分通过、退回、重提再通过；可观察 50%→100%、0→1→2 处置变化。明确记录为替代演示，不能消除 A–C 的逐级下发缺口。

补充项目全部**未执行浏览器验收**：

- H5 六页：登录、首页、工作清单、详情、反馈、个人中心；手机实机型号/浏览器/视口、触控和滚动需留证。
- officer3 初始空列表；五项逐一遗漏提示；不授权定位仍能提交；成功响应无 data 时仍正确更新界面。
- 本人密码修改/退出后刷新；sysadmin 管理端个人中心入口可达性尚需核对（当前系统管理页未接工作导航）。
- 三端标识、三个子路径直接打开和刷新、任务 hash 直达、退出后受限页面。
- 四专题及全部切换；同人多专题不重复；数字/分页明细/片区点位/流水使用同口径且不泄露原姓名、电话、住址、正文。
- 创建实际发生于 60 分钟及 24 小时边界两侧的虚构有效预警，核对滚动预警、流水和地图；不要把年度总数当作近一小时数。
- 空结果 0/“暂无记录”；无来源指标“暂未接入”；停止服务后下一刷新“更新失败”，保留原更新时间，重启恢复。记录自动 30 秒刷新前后时间。

## 历史缺口与当时的后续栈计划

**本节是旧 Python 基线的历史限制，不是当前 Java 交付状态。** 当前实现及实际验收请查 [backend/README.md](../backend/README.md)、[部署手册](deployment.md) 与 [统一浏览器验收](../tests/browser/README.md)。

此旧本地演示不是 #91 约定的 RuoYi Java/MySQL/Redis/Vue/Vant 栈。Docker Compose、Nginx、统一 HTTPS、内部数据库网络及目标栈迁移在本基线均未交付；后续打包须以实际构建产物和初始化 schema 为准，不得用空容器或 Python 代理宣称完成。云服务器没有部署授权，未执行任何云部署。

其他缺口：预警到所下发入口、档案 XLSX、完整账号/角色/部门/字典维护、专题分类建模与范围维护 UI；三端真机/浏览器 A–H 联调待实际执行。保留大屏原型与许可来源说明见 [第三方与来源声明](../THIRD_PARTY_NOTICES.md)。

文档依据：读取 #97/#91、`server.py`、三份服务文档及任务/预警/大屏/前端代码。当前文档提交未新增/运行测试，未启动浏览器；这是实际执行范围记录，不是测试禁令。TDD 技能已阅读，后续可执行必要检查及浏览器验收。
