# 预警登记、核查、下发与导入（当前 Java 交付）

当前服务为 `backend/ruoyi-admin/src/main/java/com/ruoyi/ygmm/AlertService.java`，固定 Excel 模板与导入由 `ImportService.java` / Apache POI 提供，管理界面在 `admin/`。**完整 API 以 [backend/README.md](../backend/README.md) 为准**；启动见 [deployment.md](deployment.md)，关联任务见 [task-service.md](task-service.md)。仅限虚构数据。

旧 `alert_service.py`、`alert_xlsx.py` 与 `web/alerts.js` 是 legacy 历史实现，不参与 Compose 部署。旧 Python 的 ZIP/XML 解析限制、工作表名称、SQLite 表结构和“仅直派”限制不能作为当前 Java 契约；历史运行文档见 [local-demo.md](local-demo.md)。

## 业务流程

1. county 在管理端“预警管理”关联档案，填写四专题之一、发生时间和虚构情况说明，保存为 `pending` 待核查。也可下载固定 XLSX 模板后导入，导入成功行同样待核查。
2. 人工核查为 `valid` 有效、`duplicate` 重复或 `invalid` 无效。重复须关联同档案另一条有效原预警；无效须填写原因。核查结论保存后不能重复更改。待核查、重复、无效不进入有效预警计数，不可下发。
3. 单条或勾选批量下发有效预警：可选择 `direct` 指定本单位民警，也可选择 `station` 下发到档案所属派出所，由所负责人分配。设置清单标题、办理要求和未来截止时间。
4. 民警签收、反馈；直派由 county 审核，到所路径由 station 审核，禁止本人自审。提交与退回重提都仍待处置，只有主任务审核通过才算已处置。
5. 预警详情和档案详情展示授权范围内的关联任务、反馈与历史；大屏从同一有效预警及主任务派生脱敏统计，不通过业务详情接口取敏感正文。

## 路径、权限与一致性

浏览器请求带 Bearer 身份，同源 `/api/` 经 Nginx 去前缀转发至 Java。登记、核查、导入、模板下载和下发仅县局业务管理员；所负责人可读本所预警，民警仅当前主任务归属本人。系统管理员与 screen 无这些业务详情权限。列表和直达详情使用相同服务端 scope，前端隐藏按钮不能代替权限校验。

| 方法与浏览器路径 | 请求/返回 |
| --- | --- |
| GET `/api/alerts` | `status,topic,person_id,batch_id,disposal_status,pageNum,pageSize`；`{code:200,rows,total,summary}` |
| POST `/api/alerts` | `{person_id,topic,occurred_at,description,source_key?}`；`{code:200,data:{id,status:'pending'}}` |
| GET `/api/alerts/{id}` | `{code:200,data}`，含核查、登记、主任务及历史 |
| POST `/api/alerts/{id}/verify` | `{status:'valid|duplicate|invalid',duplicate_of?,invalid_reason?}` |
| POST `/api/alerts/dispatch` | 下方批量对象，返回 `{code:200,data:{id,task_ids,created,existing}}` |
| GET `/api/alerts/template` | 默认 XLSX 的 JSON/Base64；`?format=csv` 返回 CSV 文本 |
| GET / POST `/api/alert-imports` | 批次列表 / `{source,xlsx}` 或 `{source,csv}` |
| GET `/api/alert-imports/{id}` | 批次及逐行结果 |

```json
{
  "title": "虚构预警到所清单",
  "items": [{
    "alert_id": "alert-<实际ID>",
    "dispatch_path": "station",
    "officer_id": null,
    "requirements": "核查本条虚构预警并记录结果",
    "deadline": "2027-01-10T17:00:00+08:00"
  }]
}
```

`direct` 要指定 officer_id，`station` 留空/null。日期仅为格式示例，实际 deadline 必须晚于下发时刻。每条预警只有一条主任务；再次下发返回已有主任务，不新增空清单，混合批次只为未下发项创建任务。`yg_alert_task` 唯一约束与 Spring/MySQL 事务共同保护重复操作，状态检查、预警和任务变更、历史与审计原子提交。

业务错误为 HTTP 400/403/404/409 及 `{code,msg,message}`；若依鉴权失败还需处理业务码 401。列表 summary 与授权范围、筛选共用口径：北京时间本年发生且有效为年度有效，主任务办结才年度已处置；待处置含往年有效未办结，分母为 0 时处置率为 0。日常走访不创建预警，不能增加预警数。

## 固定 XLSX / CSV 模板

预警固定五列，顺序不可变：**来源编号、档案ID、业务专题、发生时间、情况说明**。使用实际返回模板，不复制旧 Python 工作簿。当前 Java 模板为单工作表、只有标题行；不会自动导入示例预警。

- 来源编号必填，重试时保持不变，用于防重；同档案/专题/发生时间的存疑导入行跳过，不覆盖原记录。
- 发生时间用带时区 ISO8601 文本，如 `2026-12-15T09:00:00+08:00`，不可晚于当前时间。不要依赖 Excel 日期序号推断时区。
- 文件上限 1,000,000 字节的 XLSX；最多 2000 行，XLSX 工作表末行位置也受限。仅使用无宏、未加密 `.xlsx` 固定模板；CSV 保留兼容入口。
- XLSX 中空白行忽略，错误/存疑行带实际工作表行号与原因；公式行拒绝导入并报告。Java 由 POI 解析，不能沿用旧 Python 的详细 ZIP/XML 接收规则作承诺。
- 解析失败、错列、空数据或超限拒绝整个请求；业务校验失败行跳过，其他有效行可导入。批次保留来源文件名、操作人、时间、总数、新增/跳过数和逐行结果。

### JSON / Base64 传输

`GET /api/alerts/template` 返回 JSON 而非直接二进制下载：

```json
{
  "code": 200,
  "data": {
    "filename": "虚构预警导入模板.xlsx",
    "format": "xlsx",
    "content_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "encoding": "base64",
    "xlsx": "<完整XLSX文件的Base64>"
  }
}
```

前端解码为字节，以返回 MIME 和文件名保存。上传使用 `Content-Type: application/json`，不是 multipart：

```json
{"source":"虚构预警批次.xlsx","xlsx":"<完整XLSX文件的Base64>"}
```

`source` 必填，最多 200 字；`xlsx` / `csv` 必须二选一。CSV 模板响应 data 为 `{filename,format:'csv',csv}`；上传为 `{source,csv:'UTF-8文本'}`。导入成功返回 `{code:200,data:<批次>}`，批次含 `id,source,actor_id,actor_name,created_at,total,created_count,skipped_count,rows`（另保留 created/skipped 别名）。rows 为 `{line,status,reason,alert_id?}`；成功行带 alert_id，跳过行有原因。全部行跳过仍可返回成功批次，不等于新增了预警。导入 report 不覆盖已有档案/预警，重试通过来源编号继续防重。

## 当前验收证据

跨端 A–D 使用到所路径，而非旧基线的直派替代演示。测试源为 [`10-main-flow.spec.mjs`](../tests/browser/10-main-flow.spec.mjs)，跨年/权限等见 [`20-additional-scenarios.spec.mjs`](../tests/browser/20-additional-scenarios.spec.mjs)。报告和实际执行范围见 [tests/browser/README.md](../tests/browser/README.md)；只有已报告的通过项可计为通过，不能从接口实现、静态检查或旧 Python 记录推导最终 A–H 通过。
