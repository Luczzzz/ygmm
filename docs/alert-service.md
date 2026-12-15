# T04 预警登记、核查与直派

预警服务原切片基于 `integration/v1.0` 的 `019040b`；固定 Excel 模板补齐基于集成提交 `b6ff997`。使用现有 Python 标准库 / SQLite 演示服务。所有数据仅限虚构记录。服务在 `alert_service.py`，XLSX 生成和解析在 `alert_xlsx.py`，界面在 `web/alerts.js`；不修改共享任务服务或任务 UI。

## 交付与明确缺口

**#95 保持开放，等待评审与业务验收。** 已提供真实 `.xlsx` 固定模板下载和导入，同时保留 UTF-8 CSV。XLSX 使用 Python 标准库 `zipfile` / `xml.etree.ElementTree` 生成和解析，无需安装第三方依赖。仅支持本文约定的固定工作簿，不作为通用 Excel 导入器。

本次未新增或运行任何测试，也未执行浏览器业务验收。仅检查 Python AST、JavaScript 语法与 Git diff。A/B/C/H 的直派跨角色演示仍待验收；到所分配路径与三端大屏联调由集成验收完成，当前预警 UI 仅提供直派。没有预置新增预警，以免改变演示初始计数。

## 使用流程

1. 运行 `python3 server.py`，用县局账号进入管理端，打开“预警管理”。登记记录关联档案、业务专题、发生时间与情况说明，保存后为待核查。
2. 人工核查选择有效、重复或无效。重复须引用同档案的另一条有效原预警，无效原因必填；保存后结论锁定。待核查、重复和无效均不可下发或计为有效。
3. 对有效预警单条下发，或列表勾选后批量直派。指定责任民警、要求和截止时间。任务签收、反馈、审核和退回重提使用已有任务入口。预警详情展示唯一主任务、反馈版本、审核及办理历史；档案详情追加授权范围内的关联预警。
4. 下载 Excel 模板，填写后上传 `.xlsx`，也可继续上传 UTF-8 CSV；文件最多 1 MB / 2000 条非空数据行。模板只有标题行，不含会被意外导入的演示数据。列固定为 `来源编号,档案ID,业务专题,发生时间,情况说明`，来源编号必填且唯一，发生时间使用带时区 ISO 文本格式。重复来源编号、同档案/专题/时间的存疑行及格式错误行跳过，批次记录来源文件名、操作人、时间、总行数、新增/跳过数、逐行原因。XLSX 报告保留工作表实际行号（空行不导入），CSV 保留解析器实际行号（多行字段对应结束行）。
5. 在“导入批次”核对报告。来源编号应在重试导入时保持不变，防止生成第二份记录。模板本身无数据行，直接上传会提示无数据，不会产生预警。

## 接口与一致性

所有请求复用 Bearer 身份。普通接口返回 `{code:200,data:...}`，列表返回 `{code:200,rows,total,summary}`。错误复用任务服务 HTTP / 业务错误码。

| 方法与路径 | 用途 |
| --- | --- |
| GET / POST `/api/alerts` | 分页列表 / 手工登记 |
| GET `/api/alerts/{id}` | 预警详情、核查/登记历史、可访问的主任务及反馈历史 |
| POST `/api/alerts/{id}/verify` | `{status:valid或duplicate或invalid,duplicate_of,invalid_reason}` |
| POST `/api/alerts/dispatch` | `{title,items:[{alert_id,officer_id,requirements,deadline}]}` |
| GET `/api/alerts/template` | 默认 JSON data 含 `filename`（`.xlsx`）、`format:xlsx`、`content_type`、`encoding:base64`、`xlsx`（Base64 文件内容）；`?format=csv` 保留 `{filename,format,csv}` |
| GET / POST `/api/alert-imports` | 批次列表 / `{source,xlsx}`（Base64）或原 `{source,csv}`（UTF-8 文本），二选一 |
| GET `/api/alert-imports/{id}` | 批次逐行结果 |

XLSX 下载数据解码为二进制后，以返回的 MIME `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` 和文件名保存。模板是 ZIP / SpreadsheetML 工作簿，含内容类型、包关系、工作簿、工作表和文本样式；无示例数据。五列默认文本格式，避免来源编号和带时区时间被 Excel 自动转换。

导入 XLSX 须保留唯一可见的“预警导入”工作表，第一行五列标题及顺序不变。支持内联文本、共享文本（含富文本段）、数字/字符串值及 ISO 日期文本；不将 Excel 日期序号猜测转换为时间，发生时间仍须通过带时区 ISO 校验。空白单元格按缺失值处理，完全空白数据行忽略。行内公式（即使带缓存值）、布尔/错误值、非空额外列、单元格位置错误按实际行号跳过并报告；缺失字段与业务校验错误也逐行报告。错误工作表、标题、合并单元格、重复/乱序行号、外部链接或损坏工作簿使整个请求失败，不产生部分批次。仅接受无宏 `.xlsx`，不接受旧版 `.xls` 或加密文件。ZIP 最多 128 项，解压总量最多 8 MB，XML 禁用 DTD / 实体声明。文件结构和数据行数在写入前校验，原有事务和批次来源关联继续复用。

### 模板和导入 API 数据形状

以下请求仅县局业务管理员可用，需 `Authorization: Bearer <token>`。POST 使用 `Content-Type: application/json`，不使用 multipart。所有成功响应 HTTP 200，响应类型为 `application/json; charset=utf-8`。

`GET /api/alerts/template`（或 `?format=xlsx`）返回：

```json
{
  "code": 200,
  "data": {
    "filename": "虚构预警导入模板.xlsx",
    "format": "xlsx",
    "content_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "encoding": "base64",
    "xlsx": "<完整 XLSX 文件的 Base64 字符串>"
  }
}
```

`xlsx` 是标准 Base64，无 data URL 前缀或换行；此处尖括号内容仅为占位说明。客户端解码为字节，构建使用 `content_type` 的 Blob，以 `filename` 下载。接口本身没有二进制响应或 `Content-Disposition`。`server.py` 的静态 `/assets/` 路由也为 `.xlsx` 设置相同 MIME（CSV 为 `text/csv; charset=utf-8`）；当前模板动态生成，不依赖静态文件。

`GET /api/alerts/template?format=csv` 返回：

```json
{"code":200,"data":{"filename":"虚构预警导入模板.csv","format":"csv","csv":"\ufeff来源编号,档案ID,业务专题,发生时间,情况说明\r\n"}}
```

`POST /api/alert-imports` 的 XLSX 请求体：

```json
{"source":"虚构预警批次.xlsx","xlsx":"<完整 XLSX 文件的 Base64 字符串>"}
```

CSV 请求体继续使用原字段：

```json
{"source":"虚构预警批次.csv","csv":"来源编号,档案ID,业务专题,发生时间,情况说明\n虚构-001,p-1001,其他,2026-01-10T09:00:00+08:00,虚构情况说明\n"}
```

`source` 必填，去除首尾空白后记录为来源文件名，最大 200 字；`xlsx` 与 `csv` 必须且只能提供一个。文件原始字节最多 1,000,000 字节；XLSX 编码最多 1,333,336 字符，解码后再次校验字节数。HTTP JSON 请求体上限为 2,000,000 字节。工作簿格式根据内容校验，不依赖 `source` 的扩展名。

成功导入的响应同时也是 `GET /api/alert-imports/{id}` 的形状，例如：

```json
{
  "code": 200,
  "data": {
    "id": "alert-import-<批次ID>",
    "source": "虚构预警批次.xlsx",
    "actor_id": "county-user",
    "actor_name": "县局业务管理员",
    "created_at": "2026-01-10T02:00:00+00:00",
    "total": 2,
    "created_count": 1,
    "skipped_count": 1,
    "rows": [
      {"line": 2, "status": "created", "reason": "已导入，待人工核查", "alert_id": "alert-<预警ID>"},
      {"line": 5, "status": "skipped", "reason": "来源编号重复，原记录保持不变"}
    ]
  }
}
```

`total` 是报告条目数，等于 `created_count + skipped_count`，不含标题和忽略的空行。XLSX 中第 3、4 行为空时，第 5 行仍报告为 5。`created` 行带 `alert_id`，`skipped` 行不带；全部行跳过仍返回 HTTP 200 并保留批次。`GET /api/alert-imports` 返回 `{code:200,data:[上述批次对象,...]}`。来源、操作人、时间由批次持久保存；预警通过 `batch_id` 关联该批次。

### 无效工作簿和错误行处理

下表按代码控制流静态核对，尚未执行运行时或 Excel 兼容性验收。

| 输入或异常 | 结果与写入行为 |
| --- | --- |
| 同时提供/均未提供 `xlsx` 和 `csv`，无效 Base64，超限文件 | HTTP 400，无批次和预警写入 |
| 非 ZIP、必要文件缺失、XML 无效、错误内容类型、宏/加密、外部关系链接 | HTTP 400，无批次和预警写入；检查包、工作簿和工作表的关系文件 |
| 工作表数/名称/可见性错误、标题错误或缺失、合并单元格、行号重复/乱序 | HTTP 400，无批次和预警写入 |
| 无数据（含仅模板、仅空白 XLSX 数据行），或超过 2000 条需报告的数据行 | HTTP 400，无批次和预警写入 |
| 完全空白 XLSX 数据行（含只有样式的单元格） | 忽略，无报告条目，不压缩后续行号 |
| 缺失单元格、公式、布尔/错误值、非法共享文本索引、单元格位置错误、非空额外列 | 缺失值继续业务校验；其他错误整行跳过，保留实际行号与原因 |
| 来源编号重复，同档案/专题/发生时间疑似重复，缺必填、无效档案/专题/时间 | 整行跳过并报告原因，其他有效行继续；已有记录不覆盖 |
| CSV 列数错误 | 整行跳过；CSV 语法损坏、标题错误则 HTTP 400 拒绝整份 |

HTTP 错误统一为 `{code:<HTTP 状态码>,message:<原因>}`；未登录 HTTP 401，无管理权限 HTTP 403。整份校验在批次 INSERT 前完成；批次 INSERT、成功行、历史与审计处于同一事务。若之后遇到数据库冲突，HTTP 409 且整个请求回滚。表中的逐行错误以 HTTP 200 批次报告返回，不是 HTTP 错误。

列表支持 `status,topic,person_id,batch_id,disposal_status,pageNum,pageSize`。县局可查全县，所负责人仅档案本所范围，民警仅当前主任务归属本人，系统管理员和大屏账号无该业务访问权。详情使用同一 scope；主任务历史还须通过 task_service 的任务 scope，跨辖区不泄露原任务详情。批次和登记/核查/下发仅限县局。大屏脱敏聚合由下游接入，不通过这些业务详情接口。

`alerts` 包含共享服务要求的 `id,person_id,status`；核查状态为 `pending/valid/duplicate/invalid`。只有 `valid` 可调用 `task_service.create_task_list`。处置状态从 `tasks(task_type='alert',alert_id)` 的唯一主任务派生，不把核查状态改成 completed。主任务通过审核才已处置，提交、退回、重提均待处置。已有 `tasks_main_alert` 唯一索引约束保留；重复直派返回已有主任务，不另建空清单。混合批次只为尚未下发项创建新任务，任一新项无效则整个请求回滚。

每次告警请求在同一连接上 `BEGIN IMMEDIATE`，校验、预警变更、任务清单创建、历史和审计共同提交或回滚，无内部 commit 或第二个写连接。导入报告和成功行也同事务提交；跳过行为校验错误在入库前判定，不覆盖原记录。审计只记录动作与 ID，不写情况说明、无效原因或反馈正文。

summary 与列表共用权限和筛选：年度按 occurred_at 北京时间所属年，只统计有效预警；年度已处置由主任务 completed 派生；待处置包含往年有效未办结；无年度有效记录时处置率显示 0。日常走访不写 alerts，因此不会增加预警计数。这是预警管理的核对口径，完整大屏与地图联动仍待集成。

## 评审后待完成

- 评审固定 XLSX 模板下载、Excel 保存后的回传、空白行及错误行报告；本次仅静态检查，未运行导入或下载验收。
- 在隔离虚构数据环境通过浏览器演示两条有效、一条重复、一条无效；部分审核通过、退回重提后全部通过；重复下发/审核、跨年积压及越权详情检查。
- 集成 T03 到所路径和 T05 大屏口径，复验父规格 A/B/C/H；本次不声称通过这些场景。
