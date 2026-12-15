# T04 预警登记、核查与直派

基于 `integration/v1.0` 的 `019040b`，使用现有 Python 标准库 / SQLite 演示服务。所有数据仅限虚构记录。服务在 `alert_service.py`，界面在 `web/alerts.js`；不修改共享任务服务或任务 UI。

## 交付与明确缺口

**#95 保持开放，尚未完全满足验收。固定 Excel 模板 / XLSX 导入未实现。** 当前只提供 UTF-8 CSV 模板和 CSV 导入，不包含 Excel 解析库、XLSX 文件或 XLSX 支持。不要把 Excel 能打开 CSV 等同于支持 XLSX。后续评审需确定依赖打包方式和 XLSX 实现路径，例如将 openpyxl 纳入显式依赖与部署安装流程，再补充真实 XLSX 模板下载和工作簿解析。

本次未新增或运行任何测试，也未执行浏览器业务验收。仅检查 Python AST、JavaScript 语法与 Git diff。A/B/C/H 的直派跨角色演示仍待验收；到所分配路径与三端大屏联调由集成验收完成，当前预警 UI 仅提供直派。没有预置新增预警，以免改变演示初始计数。

## 使用流程

1. 运行 `python3 server.py`，用县局账号进入管理端，打开“预警管理”。登记记录关联档案、业务专题、发生时间与情况说明，保存后为待核查。
2. 人工核查选择有效、重复或无效。重复须引用同档案的另一条有效原预警，无效原因必填；保存后结论锁定。待核查、重复和无效均不可下发或计为有效。
3. 对有效预警单条下发，或列表勾选后批量直派。指定责任民警、要求和截止时间。任务签收、反馈、审核和退回重提使用已有任务入口。预警详情展示唯一主任务、反馈版本、审核及办理历史；档案详情追加授权范围内的关联预警。
4. 导入按钮仅接受 UTF-8 CSV，最多 1 MB / 2000 行。模板只有标题行，不含会被意外导入的演示数据。列固定为 `来源编号,档案ID,业务专题,发生时间,情况说明`，来源编号必填且唯一，发生时间使用带时区 ISO 格式。重复来源编号、同档案/专题/时间的存疑行及格式错误行跳过，批次记录来源、操作人、时间、总行数、新增/跳过数、逐行原因。
5. 在“导入批次”核对报告。来源编号应在重试导入时保持不变，防止生成第二份记录。模板本身无数据行，直接上传会提示无数据，不会产生预警。

## 接口与一致性

所有请求复用 Bearer 身份。普通接口返回 `{code:200,data:...}`，列表返回 `{code:200,rows,total,summary}`。错误复用任务服务 HTTP / 业务错误码。

| 方法与路径 | 用途 |
| --- | --- |
| GET / POST `/api/alerts` | 分页列表 / 手工登记 |
| GET `/api/alerts/{id}` | 预警详情、核查/登记历史、可访问的主任务及反馈历史 |
| POST `/api/alerts/{id}/verify` | `{status:valid或duplicate或invalid,duplicate_of,invalid_reason}` |
| POST `/api/alerts/dispatch` | `{title,items:[{alert_id,officer_id,requirements,deadline}]}` |
| GET `/api/alerts/template` | JSON data 包含 filename、csv、format；CSV 模板，不是 XLSX |
| GET / POST `/api/alert-imports` | 批次列表 / `{source,csv}` 导入 |
| GET `/api/alert-imports/{id}` | 批次逐行结果 |

列表支持 `status,topic,person_id,batch_id,disposal_status,pageNum,pageSize`。县局可查全县，所负责人仅档案本所范围，民警仅当前主任务归属本人，系统管理员和大屏账号无该业务访问权。详情使用同一 scope；主任务历史还须通过 task_service 的任务 scope，跨辖区不泄露原任务详情。批次和登记/核查/下发仅限县局。大屏脱敏聚合由下游接入，不通过这些业务详情接口。

`alerts` 包含共享服务要求的 `id,person_id,status`；核查状态为 `pending/valid/duplicate/invalid`。只有 `valid` 可调用 `task_service.create_task_list`。处置状态从 `tasks(task_type='alert',alert_id)` 的唯一主任务派生，不把核查状态改成 completed。主任务通过审核才已处置，提交、退回、重提均待处置。已有 `tasks_main_alert` 唯一索引约束保留；重复直派返回已有主任务，不另建空清单。混合批次只为尚未下发项创建新任务，任一新项无效则整个请求回滚。

每次告警请求在同一连接上 `BEGIN IMMEDIATE`，校验、预警变更、任务清单创建、历史和审计共同提交或回滚，无内部 commit 或第二个写连接。导入报告和成功行也同事务提交；跳过行为校验错误在入库前判定，不覆盖原记录。审计只记录动作与 ID，不写情况说明、无效原因或反馈正文。

summary 与列表共用权限和筛选：年度按 occurred_at 北京时间所属年，只统计有效预警；年度已处置由主任务 completed 派生；待处置包含往年有效未办结；无年度有效记录时处置率显示 0。日常走访不写 alerts，因此不会增加预警计数。这是预警管理的核对口径，完整大屏与地图联动仍待集成。

## 评审后待完成

- 确认并实现真实 XLSX 模板下载和导入、依赖锁定/安装及部署支持，或由规格负责人明确变更验收格式。
- 在隔离虚构数据环境通过浏览器演示两条有效、一条重复、一条无效；部分审核通过、退回重提后全部通过；重复下发/审核、跨年积压及越权详情检查。
- 集成 T03 到所路径和 T05 大屏口径，复验父规格 A/B/C/H；本次不声称通过这些场景。
