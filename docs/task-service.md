# T02 共享任务服务

基于 `ac3470e` 的 Python 标准库 / SQLite 架构。服务实现位于 `task_service.py`，HTTP 身份和事务入口位于 `server.py`，界面位于 `web/tasks.js`。不依赖若依运行时，但任务接口采用成功码 200 的普通/分页响应。所有示例仅用于虚构数据。

## 身份与响应

沿用 `POST /api/login` 的 `{username,password}`，返回顶层 `token,account`。其余请求使用 `Authorization: Bearer <token>`。现有 `/api/me` 返回顶层 `account`。

任务普通查询和创建返回 `{code:200,data:...}`。分页返回 `{code:200,msg:"查询成功",rows:[],total:0}`，空列表正常。签收、反馈、审核返回 `{code:200,msg:"操作成功"}`，没有 data。错误使用 HTTP 400/401/403/404/409 和 `{code,message}`。前端同时识别 HTTP 和业务码，不以 data 是否存在判断成功。

## 精确路由

| 方法和路径 | 输入 | 输出/权限 |
| --- | --- | --- |
| GET `/api/dictionaries` | 无 | data: `{options:[{kind,value,label}],task_types:{value:label},statuses:{value:label}}`；业务角色可读 |
| GET `/api/task-officers` | 无 | data: `[{id,name,username,department_id}]`；县局查看在用民警，所负责人仅本所 |
| POST `/api/task-lists` | 下方创建对象 | data: `{id,task_ids:[id]}`；仅县局 |
| GET `/api/task-lists` | 无 | data: 清单汇总数组；仅计当前用户可见任务 |
| GET `/api/tasks` | query: `pageNum`（默认1）, `pageSize`（默认20，最大200）, `status,list_id,person_id,department_id` | rows/total 分页；所有过滤均与权限范围相交 |
| GET `/api/tasks/{id}` | 无 | data: 任务详情、反馈版本和历史；列表与详情使用同一 scope |
| POST `/api/tasks/{id}/sign` | 无或 `{}` | 仅当前承办民警，待签收→待反馈 |
| POST `/api/tasks/{id}/feedback` | 下方反馈对象 | 仅当前承办民警，待反馈/已退回→待审核 |
| POST `/api/tasks/{id}/review` | `{feedback_id,decision:"approve"或"return",reason}` | 按下发路径一级审核；退回原因必填 |
| PUT/DELETE `/api/tasks/{id}` | 任意 | 409；无直接编辑或删除入口 |

GET 详情写访问审计，状态操作写办理历史与审计。审计不保存反馈正文或完整档案信息。系统管理员和大屏账号无任务业务访问权限。县局可查看所有任务，所负责人仅本所，民警仅 officer_id 为本人。直派仅县局审核；到所路径仅本所负责人审核；任何路径都禁止承办人或本版本提交人自审。

### 创建清单

```json
{
  "title": "第一批日常走访",
  "items": [
    {
      "person_id": "p-1001",
      "task_type": "visit",
      "dispatch_path": "direct",
      "department_id": "station_a",
      "officer_id": "officer-user",
      "requirements": "联系监护人并记录本次走访情况",
      "deadline": "2027-01-10T17:00:00+08:00"
    }
  ]
}
```

一次 1–200 条任务，整批事务提交或回滚；标题最多120字，要求最多4000字。任务类型为 `visit` 日常走访、`education` 帮扶教育、`screening` 专项排摸、`alert` 预警处置。界面从档案勾选一条或多条，支持前三类直派。责任单位须与档案辖区相同，责任民警须为本单位在用 officer；各条任务可以指定不同民警。deadline 为带时区 ISO 时间且晚于下发时间。

共享服务同时接受 `dispatch_path:"station"`，此时 officer_id 须为空，初始待分配。T03 接入分配/转派动作和界面；本切片没有这些动作。`direct` 必须指定 officer_id，初始待签收。

`alert` 必须提供 alert_id；当前适配约定是 T04 创建 `alerts` 表，至少有 `id,person_id,status`，仅 `status='valid'` 可派发。尚无表时拒绝派发，不会伪造预警。T04 如采用其他核查字段，应修改创建服务中的预警校验适配，不绕过共同事务或唯一索引。非预警任务本入口拒绝 alert_id。

### 反馈与审核

```json
{
  "handled_at": "2026-12-16T10:00:00+08:00",
  "method": "home",
  "result": "done",
  "content": "已完成本次虚构走访，后续按要求跟进。",
  "follow_up": false
}
```

五项均必填，follow_up 必须为 JSON 布尔值。处置时间不可晚于提交时间。前端默认当前本地时间并转换带时区时间，退回时预填上一版。method/result 仅接受启用字典值；具体反馈最多4000字，不要求定位和附件。逾期仍可提交。

```json
{"feedback_id":"feedback-…","decision":"return","reason":"请补充本次联系结果"}
```

审核必须引用当前最新反馈 ID，防止旧页面审核新版本。退回原因最多2000字且非空；通过的意见选填。每个反馈仅一条审核。重复通过返回409，不新增反馈、历史或工作量。退回后只能新增下一版反馈，原反馈及意见不覆盖。

## 数据结构和事务约定

- `task_lists`: id/title/created_by/created_at。
- `tasks`: id/list_id/person_id/task_type/dispatch_path/department_id/officer_id/status/requirements/deadline/alert_id/created_by/created_at/updated_at/signed_at/first_submitted_at/completed_at。所有时间保存为 UTC ISO 字符串。
- `task_feedback`: id/task_id/version/handled_at/method/method_label/result/result_label/content/follow_up/submitted_by/submitted_at。唯一 `(task_id,version)`，字典标签快照保护历史展示。
- `task_reviews`: id/feedback_id/decision/reason/reviewed_by/reviewed_at。feedback_id 唯一，意见对应具体版本。
- `task_history`: 自增 id/task_id/action/actor_id/created_at/feedback_id/details（JSON）。动作 dispatch/sign/feedback/approve/return/read；details 只写必要元数据，反馈提交含 version。
- `dictionaries`: 主键 `(kind,value)`，label/active/sort_order。反馈 kind 为 feedback_method、feedback_result；T03 可接字典维护，停用不会影响历史标签。

任务状态值：`pending_assignment,pending_sign,pending_feedback,pending_review,returned,completed`。`tasks_main_alert` 对 task_type=alert 且 alert_id 非空建唯一索引。task_service.initialize(db) 在已有 T01 数据库上幂等建表，保留原档案和账号。

HTTP 每次任务请求在一个连接上 `BEGIN IMMEDIATE`，状态检查、变更、反馈/审核、历史与审计一起提交；异常回滚。调用 `create_task_list(db,user,data)`、`mutate_task(db,user,tid,action,data)` 的下游必须同样先获取写事务。get_task/scope 为共享数据权限边界，task_json/detail/list_tasks 为响应边界。不要在事务中另开连接写同一任务。

任务详情包含任务原始字段和 person_name/home_area/topics/officer_name/department_name/list_title/task_type_name/status_name/overdue/can_sign/can_feedback/can_review。另带 feedback 数组（含提交人姓名、review 对象或 null）与 history 数组（含 actor_name、解析后的 details）。操作能力字段仅供界面显示，服务端仍重复校验。

清单汇总字段：id/title/created_at/total/completed/states（各状态计数）/departments（单位ID→total/completed）/completion_rate（0–100百分比）。归档档案保持引用；任务查询不依赖档案 active，既有历史不丢失。任务办理不修改档案专题或分类。

## T03 / T04 / T05 接入点

T03 在同一任务表补分配/转派，保留 department_id 和下发路径，追加交接历史，改 officer_id 后旧承办人自然失去任务访问权限；不要覆盖已完成的反馈/审核。T04 通过共同创建服务下发预警，保留唯一主任务约束。T05 从 completed 任务按 completed_at 汇总走访量，以 task_type=visit 按次计；不得从 feedback 数量推算办结量。预警处置从有效预警及其唯一主任务状态计算。

逾期派生为 `(first_submitted_at 或当前时间)>deadline`；首次提交时间只写一次，退回重提不改变首次反馈时效。已按时提交而等待审核不会变逾期，逾期提交后标记保留。

## 运行与验收限制

`python3 server.py` 提供 `/admin/`、`/h5/`、`/screen/`。无需额外依赖。H5 使用 `#task/{id}` 详情链接；直接链接仍经服务端权限校验。按工作区指令未新增或运行测试，浏览器跨角色验收尚未执行。部署、若依迁移、分配转派界面、预警和完整大屏联动由下游交付。

## 新任务标记补充

`is_new` 和 `indicator=new` 采用同一口径：首次下发 `created_at` 位于滚动24小时内、当前状态待签收、signed_at 为空，且不可变 task_history 中没有任何 sign 记录。超过24小时的待签收仍留在“待办”，但不再标为新任务。已签收后转派会清空 signed_at，历史签收记录仍会阻止其重新被标为新任务。该标记不是“未读”；查看详情不会消除标记，不新增任务状态。新下发到所任务须完成分配进入待签收后才可能满足该口径。
