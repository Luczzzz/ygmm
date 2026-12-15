# T05 只读演示大屏

基于 #96 / #91 和 `b6ff997` 的 Python / SQLite 底座。`screen_service.py` 统一生成聚合、脱敏明细、地图与流水。实际入口为 `/screen/`（兼容 `/screen`），从用户提供的静态原型复制为 `web/screen.html`；原始未跟踪原型不修改。

## 运行与权限

按根 README 安装当前演示依赖后执行 `python3 server.py`。使用 `screen / Demo123!` 登录本地演示大屏；已修改密码的库使用修改后的密码。与管理端共用 `/api/login` 和 Bearer 身份，跨角色演示使用独立浏览器会话。大屏不会自动登录。

所有 `/api/screen/*` 仅允许 `role=screen`。县局部门账号可查全县，其他部门的大屏账号仅可查同部门记录。系统管理员、县局、所负责人和民警不能通过该入口读取大屏数据。所有写方法返回 405（非大屏角色先返回 403）；业务任务和预警接口继续拒绝大屏角色。

查询不写业务表；每次请求用一个 SQLite 读事务。接口只输出掩码姓名、稳定记录标识、专题、状态、时间和虚构片区；不输出电话、详细地址、原姓名、预警描述、反馈正文或操作人姓名。

## 共享查询与接口

| GET 路径 | 返回 |
| --- | --- |
| `/api/screen/snapshot` | `{code:200,data:{query,metrics,people,topics,feed,map,environment,refresh_seconds}}`；页面的统一刷新入口 |
| `/api/screen/summary` | 同一快照结构；替换旧的简易 summary 响应，新增 `code/data` 封装 |
| `/api/screen/metrics` | 同一快照结构，便于一次核对关联统计 |
| `/api/screen/details` | `{code:200,rows,total,state,query}`；按 metric 分页 |
| `/api/screen/feed` | `{code:200,data:{rows,total,window_hours:24,query}}` |
| `/api/screen/map` | `{code:200,data:{points,unmapped_alert_ids,synthetic:true,precision,window_hours:24,notice,query}}` |

公共参数：`topic=all|防性侵|防犯罪|防自杀|其他`，默认 all；`as_of` 为带时区 ISO 时间，默认请求当前时刻，不允许未来时间。`query` 返回相同专题、部门与北京时间统计年，以及年度、24小时、60分钟窗口起点。页面每 30 秒获取统一快照，也支持立即刷新；专题切换使旧请求失效，避免慢响应覆盖新专题。明细沿用快照的 `as_of` 时间窗口。该参数仅固定窗口，当前档案关注和当前主任务状态仍是实时状态，不提供历史状态重建；并发办理后的明细以最新持久化状态为准，下次快照刷新对齐。

`details` 另接受 `metric`（下表中可列明细的键）、`pageNum`（默认1）、`pageSize`（默认20、最大200）。无筛选搜索，防止客户端筛选造成总数与数字不一致。年度处置率通过分子 `annual_completed` 和分母 `annual_valid` 核对，不返回虚构的百分比明细。字段缺失的指标返回 `state=not_connected`、空明细；已接入的空结果返回 `state=connected`、`total=0`。

| 指标键 | 口径 |
| --- | --- |
| people | 当前有效且满足 WCN 范围的档案，按档案 ID 去重；选专题时与当前关注专题相交 |
| local | people 中户籍、暂住、学籍至少一项在本地 |
| other | people 中非本地且属于省内盗窃前科范围；与 local 不重复 |
| annual_valid | 北京时间本年度发生的有效预警，仅 `alerts.status=valid` |
| annual_completed | annual_valid 中唯一主处置任务 `tasks.task_type=alert` 且 `status=completed` |
| annual_rate | annual_completed / annual_valid ×100，保留两位小数；无分母为0 |
| pending | 所有年份有效预警中主任务尚未办结者，含未下发、待审核、已退回和往年积压 |
| visits | 本年度 `completed_at` 内的 `task_type=visit,status=completed` 任务，每条一次；专题取档案当前关注 |
| recent_warnings | 滚动60分钟内发生的有效预警 |

待核查、重复、无效预警不进入聚合、地图或流水。反馈提交、退回、重提均不计作处置；任务唯一约束和审核状态确保重复审核不增加工作量。人员、预警、走访、流水和地图均限制在当前有效且满足 WCN 范围的档案集合。软归档或移出范围后，该档案退出当前大屏统计；业务表继续保留既有预警、任务和审核历史。预警专题以预警自身 topic 为准，无需从人员分类猜测。

## WCN 范围迁移与演示假设

启动时幂等创建独立 `person_screen_scope` 表，主键 `person_id` 引用档案。显式布尔字段：`local_household`（本地户籍）、`local_temporary`（本地暂住）、`local_school`（本地学籍）、`provincial_theft`（省内对接盗窃前科范围），均约束为0或1。

旧档案回填默认 `(1,0,0,0)`。数据库 INSERT trigger 让所有后续新增和导入的档案同样显式落库为 `(1,0,0,0)`。这是**虚构演示假设**，表示新旧演示记录默认模拟本地户籍，不声称已核实户籍或已对接外部底库。重复启动不会覆盖已配置的标记；不从 `categories`、姓名、地区文本推断范围。当前切片不提供范围维护 UI；准备范围专项演示数据时须显式更新这些标记并记录其虚构来源。

WCN 为 `active AND (local_household OR local_temporary OR local_school OR provincial_theft)` 的档案集合，按主键只计一次。本地、省内盗窃前科同时满足仍只计一人；各专题独立计算，同专题多分类不会增加人数。学生、前科、专题分类细分、宣教活动、外部监测与历史趋势缺少可靠业务字段，保持“暂未接入”。

## 界面与地图

保留原型蓝色配色、1920×1080桌面构图、卡片动效、四专题与脱敏弹窗。小屏提供纵向布局。预警分类没有对应字段，原分类格替换为年度有效、年度已处置、待处置和处置率。每个专题提供年度日常走访数。支持全部专题；页面上方全量/本地/外地数字同样遵循当前专题，点击查看同一口径明细。

地图使用随 HTML 交付的原创 SVG 虚构片区示意，既不加载 AMap 瓦片也不访问 CDN；没有地图/图表第三方运行时依赖。后端将近24小时流水按责任单位聚合到固定虚构示意坐标，包含同一组 alert_ids，无个人坐标或真实地址。未配置示意片区的记录放入 `unmapped_alert_ids`，不随意生成点位。流水仍保留这些记录。点击流水可查看同一实际记录的脱敏内容。

接口失败显著提示“更新失败”，保留上次成功数据与原更新时间；切换专题后加载失败不显示上个专题数据。已接入空结果显示0和“暂无记录”；未接入分项显示“暂未接入”。不存在随机数补齐、随机明细生成器或7秒预警推送。时钟不修改数据更新时间。

## 检查与后续验收

按当前工作区和任务要求，**未新增或运行测试**，未执行跨角色浏览器业务验收。仅做 Python AST、JavaScript 语法、静态 UI 检测和 Git diff 检查。UI检测中继承原型的发光、渐变、卡片和呼吸动画提示依据“保留原型”要求保留。

#91 B–F/H 与 #96 的浏览器验收仍由集成阶段完成：同批两条有效预警提交后已处置0，部分通过后1，退回重提通过后2；独立走访只增加走访数；跨专题同人按 ID 去重；往年积压只增加待处置；待核查/重复/无效排除；大屏写入与业务接口越权均拒绝。另核对四专题、窗口边界、脱敏分页、空结果、断网错误和30秒刷新。当前交付不声称上述场景已通过。
