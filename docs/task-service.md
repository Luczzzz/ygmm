# 共享任务服务（当前 Java 交付）

当前实现为 `backend/ruoyi-admin/src/main/java/com/ruoyi/ygmm/TaskService.java`，由 `BusinessController` 提供同源 API，使用 MySQL 8、若依身份与 Redis 会话。**当前完整接口契约以 [backend/README.md](../backend/README.md) 为准**；启动与初始化见 [deployment.md](deployment.md)，验收执行和证据见 [tests/browser/README.md](../tests/browser/README.md)。仅使用虚构数据。

旧 `task_service.py`、`server.py` 和 `web/tasks.js` 保留作 legacy 历史实现，不是本部署的服务入口。旧 SQLite 表结构、`BEGIN IMMEDIATE` 和 Python 函数接入约定不适用于当前 Java 服务；历史运行说明见 [local-demo.md](local-demo.md)。

## 身份、路径与响应

浏览器统一请求 `/api/`，Nginx 去掉此前缀转发到 Java 根路径。下表列浏览器路径：

- `POST /api/login {username,password}` 返回顶层 `code:200,token,account,environment`。
- 使用 `Authorization: Bearer <JWT>`；`GET /api/me` 返回顶层 account。
- 普通任务查询/创建为 `{code:200,data:...}`，分页为 `{code:200,rows:[],total}`。
- 分配、转派、签收、反馈和审核成功为 `{code:200,msg}`，**可以没有 data**，不能因 data 缺失判为失败。
- 业务错误使用 HTTP 400/403/404/409 与 `{code,msg,message}`；鉴权失败还需识别若依业务码 401，不能只检查 HTTP。

| 方法与路径 | 输入/用途 |
| --- | --- |
| GET `/api/dictionaries` | `data:{options,task_types,statuses}`；反馈方式/结果读取若依字典 |
| GET `/api/task-officers` | 可选择的在用民警；所负责人只看本所 |
| GET / POST `/api/task-lists` | 授权范围内清单汇总 / 县局批量下发 |
| GET `/api/tasks` | `pageNum,pageSize,status,list_id,person_id,department_id,indicator`；rows/total |
| GET `/api/tasks/{id}` | 详情、反馈版本、对应审核意见、办理/交接历史和 can_* |
| POST `/api/tasks/{id}/assign` | `{officer_id}`；本所负责人分配到所任务 |
| POST `/api/tasks/{id}/transfer` | `{officer_id,reason,expected_officer_id?}`；原承办人、新承办人及原因留痕 |
| POST `/api/tasks/{id}/sign` | `{}`；本人待签收→待反馈 |
| POST `/api/tasks/{id}/feedback` | 五项反馈；本人待反馈/已退回→待审核 |
| POST `/api/tasks/{id}/review` | `{feedback_id,decision:'approve|return',reason}` |
| PUT / DELETE `/api/tasks/{id}` | 拒绝直接修改/删除，409 |

`indicator` 包括 `new,todo,overdue,reviewable,assignable,returned`，所有筛选均与服务端权限范围相交。清单汇总包含总数、完成数、各状态数、单位分组及完成率，不因一个任务退回而撤销同清单其他办结项。

## 创建、分配与范围

```json
{
  "title": "虚构演示走访清单",
  "items": [{
    "person_id": "p-1001",
    "task_type": "visit",
    "dispatch_path": "direct",
    "department_id": "station_a",
    "officer_id": "officer-user",
    "requirements": "记录本次虚构走访结果",
    "deadline": "2027-01-10T17:00:00+08:00"
  }]
}
```

日期仅是格式示例，实际 deadline 必须晚于当前下发时间。一次 1–200 条，标题最多 120 字，办理要求最多 4000 字。支持 `visit` 日常走访、`education` 帮扶教育、`screening` 专项排摸、`alert` 预警处置。

- `direct` 指定档案责任单位的在用民警，初始 `pending_sign`，由县局一级审核。
- `station` 的 officer_id 为空/null，初始 `pending_assignment`，本所负责人分配后待签收，并由本所负责人一级审核。
- 预警处置从有效预警下发，保留 alert_id 和唯一主任务；普通档案任务不得附带 alert_id。预警路径见 [alert-service.md](alert-service.md)。
- 转派只在允许的未办结状态进行，同所更换承办人、填写原因，保留责任单位及原下发路径；原民警随即失去任务查看/办理权限，仍由服务端逐次校验。
- 县局可查全县任务，所负责人仅本所，民警仅本人。系统管理权限不等于业务权限；screen 无任务业务访问权。前端 can_* 只用于显示，不能替代服务端角色、菜单权限、部门和归属校验。

## 反馈、退回与办结

```json
{
  "handled_at": "2026-12-15T10:00:00+08:00",
  "method": "home",
  "result": "done",
  "content": "已完成本次虚构联系，按要求记录结果。",
  "follow_up": false
}
```

五项均必填：时间使用带时区 ISO8601 且不晚于提交时刻；method/result 必须为启用字典值（示例值应先与 `/dictionaries` 核对）；content 最多 4000 字；follow_up 必须是 JSON 布尔值。无需定位、照片或附件，逾期仍可反馈。

审核引用当前最新 feedback_id。退回必须写原因；重提新增下一版，原反馈与对应审核不覆盖。承办人/本版提交人不得自审。仅审核通过进入 `completed` 并写 completed_at，提交、退回和重提均不计办结。重复审核返回冲突，不重复计算工作量。办结记录没有直接编辑/删除入口。

状态序列：`pending_assignment → pending_sign → pending_feedback → pending_review → completed`；退回进入 `returned`，补充后回到 `pending_review`。

### 逾期与新任务

- 逾期按 `(first_submitted_at 或当前时间) > deadline` 派生。首次提交时间只写一次，退回重提不重算；按时提交但等待审核不会变逾期，首次逾期提交的标记保留。
- `is_new` / `indicator=new`：首次下发在滚动 24 小时内，当前待签收且未签收，历史中也没有 sign。查看详情不消除标记；转派清空当前签收时间也不能把曾签收任务变成新任务。到所任务分配为待签收后才可能满足条件。

## 持久化与统计接入

当前业务聚合保存在 MySQL `yg_record` JSON 文档，若依账号/组织/字典使用上游表。`BusinessController` 的 Spring 事务和 `yg_lock` 行锁将状态检查、版本/审核、历史及审计共同提交；`yg_alert_task` 以预警 ID 唯一约束主任务。这里不是旧 Python 的 task_feedback/task_reviews SQLite 关系表。

该演示采用串行写锁以简化一致性，不是高吞吐生产设计。审计记录人员、动作、对象和时间元数据，不保存反馈正文。任务办理不自动改变档案专题分类；软归档保留既有办理记录。大屏走访仅从本年度审核通过的 `visit` 按任务计一次，预警处置仅从有效预警及唯一主任务办结派生，不能数反馈版本。

## 验收定位

当前跨端主流程由 [`10-main-flow.spec.mjs`](../tests/browser/10-main-flow.spec.mjs) 驱动：到所分配、部分通过/退回、50%→100%、两版反馈、重复审核、直派审核与大屏联动。权限、转派/逾期等见 [`20-additional-scenarios.spec.mjs`](../tests/browser/20-additional-scenarios.spec.mjs)。实现说明和测试存在不等于已通过；实际执行结果、失败及未执行项以 [浏览器报告说明](../tests/browser/README.md) 和对应证据为准。
