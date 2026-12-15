# 阳光沐苗 Java 演示后端

Java 17、RuoYi-Vue v3.9.3、Spring Boot 4.1.2 单体，MySQL 8 与 Redis。保留上游 LICENSE；来源见 UPSTREAM.md。真实若依 BCrypt 账号、JWT 和 Redis 登录状态；本服务替换 Python HTTP 服务。

## 构建和启动

```sh
mvn -f backend/pom.xml package
java -jar backend/ruoyi-admin/target/ruoyi-admin.jar
```

端口 8080，context `/`。Nginx 把 `/api/` 去前缀；浏览器 `/api/login` 到后端 `/login`。无鉴权 `GET /health` 检查数据库和 Redis，返回 `{code:200,ok:true,environment:"演示环境"}`。

MySQL 数据库 `ygmm`、应用用户 `ygmm`。按顺序在选中的数据库执行 `sql/ry_20261117.sql`、`sql/quartz.sql`、`sql/ygmm.sql`，没有硬编码 USE。首次初始化和重置可用 `backend/sql/reset.sh`（mysql CLI；YGMM_DB_HOST/PORT/NAME/USER，MYSQL_PWD）。重置脚本会重建全部演示表、重置演示账户和密码；需同时清理专用演示 Redis 数据库并重启应用，避免旧权限缓存。不要用于真实资料。

环境变量：`SPRING_DATASOURCE_DRUID_MASTER_URL/USERNAME/PASSWORD`；也支持 `YGMM_DB_URL/USER/PASSWORD`。默认数据库 URL `jdbc:mysql://localhost:3306/ygmm?useUnicode=true&characterEncoding=utf8&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Shanghai`。Redis 使用 `SPRING_DATA_REDIS_HOST/PORT/PASSWORD`，兼容 `SPRING_REDIS_HOST/PORT/PASSWORD`；`TOKEN_SECRET` 配置 JWT 密钥。`YGMM_PROFILE` 与 `YGMM_LOG_PATH` 配置上传与日志路径。MySQL/Redis 由部署保持内部网络。

## 账号和权限

全部密码 `Demo123!`。`sysadmin`（system_admin，普通用户ID100）、`county`（county_admin）、`station`（station_lead，城关）、`officer`（officer，城关）、`officer3`（officer，城关同所）、`officer2`（officer，西屏）、`screen`（screen）。上游 admin/ry 账号停用，无可登录超级管理员。验证码与开放注册关闭。初始仅两个虚构档案，没有预警、任务、走访。

系统管理员只管理若依部门、账号、角色和字典，不拥有业务数据权限；业务角色必须单独授予。系统管理完整沿用 `/system/user`、`/system/role`、`/system/dept`、`/system/dict/*` 上游接口和菜单。业务权限为独立 `ygmm:*` 菜单功能项，固定业务页面路由由 admin Vue 提供。业务列表和详情使用同一部门、承办人范围。反馈与审核禁止自审；screen 账号只读。敏感电话默认脱敏，备注不输出；访问审计只记录操作者/动作/对象/时间，不保存敏感正文。

## API 兼容约定

所有地址以下为后端根路径。JSON snake_case 业务字段与旧演示接口兼容。`/login` POST `{username,password}` 返回 `{code:200,msg,token,account,environment}`；令牌 `Authorization: Bearer <JWT>`。`/me` GET 返回 `{code:200,account,environment}`。`account` 字段 `id,username,name,role,role_name,department_id,department,active`，业务ID兼容 `county-user/station-user/officer-user/officer-peer-user/officer-b-user`，部门ID `county/station_a/station_b`。`/getInfo` 保留若依顶层 user/roles/permissions 并增加 account/environment；`/getRouters` 返回上游系统管理路由。`/logout` POST 若依退出。`/password` PUT `{current_password,new_password}` 修改BCrypt密码并撤销本人全部会话；也保留上游 `/system/user/profile/updatePwd`。

- `GET /departments`：原始数组 `{id,name,parent_id}`，县局/系统管理员。
- `/persons` GET 原始数组，支持 q/topic；POST 新增。`/persons/{id}` GET详情/PUT编辑/DELETE软删除；返回原始对象。新增编辑 `{name,birth_year,gender,phone,home_area,department_id,officer_id,topic_categories:{专题:[分类]},local_household,local_temporary,local_school,provincial_theft,notes}`；保留 topics/categories 旧字段转换。详情增加授权 tasks/alerts。专题分类独立存储，一个专题多分类只计一人。归档不删除历史任务、预警或走访指标。
- `GET /persons/template`、`GET /alerts/template`：`{code:200,data:{filename,format:'xlsx',content_type,encoding:'base64',xlsx}}`，也支持 `?format=csv`。
- `POST /imports/persons {source,xlsx}`（或 csv）：原始批次对象；`GET /imports` 原始批次数组。`POST /alert-imports {source,xlsx}` 与 GET列表/`/{id}` 使用 `{code:200,data}`。批次字段 id/source/actor/created_at/total/created/skipped/rows，行 line/status/reason/person_id或alert_id。存疑/重复行跳过，不覆盖；POI读取XLSX且拒绝公式，1MB、2000行上限。档案固定九列：姓名、出生年份、性别、联系电话、所在地区、责任单位、责任民警账号、业务专题、分类。专题和分类用 `|` 分隔；分类也可写 `防性侵:分类甲|分类乙;其他:分类丙` 表达各专题独立分类。预警固定五列：来源编号、档案ID、业务专题、发生时间、情况说明；时间使用带时区ISO8601。
- `GET /task-officers` `{code:200,data:[...]}`；`GET /dictionaries` `{code:200,data:{options,task_types,statuses}}`，反馈方式和结果从若依 sys_dict_data 实时读取，可在系统管理维护。
- `GET /task-lists` `{code:200,data:[清单及部门状态计数/完成率]}`；POST `{title,items:[{person_id,task_type:'visit|education|screening|alert',dispatch_path:'direct|station',department_id,officer_id,requirements,deadline,alert_id}]}` 返回 `{code:200,data:{id,task_ids}}`。直派指定本所民警，下发到所 officer_id 为 null。
- `GET /tasks` `{code:200,rows,total}`，过滤 status/list_id/person_id/department_id/indicator（new/todo/overdue/reviewable/assignable/returned），分页 pageNum/pageSize。`GET /tasks/{id}` `{code:200,data}` 包含 feedback各版本及review/history和 can_*。
- `POST /tasks/{id}/assign {officer_id}`；`/transfer {officer_id,reason,expected_officer_id?}`；`/sign {}`；`/feedback {handled_at,method,result,content,follow_up:boolean}`；`/review {feedback_id,decision:'approve|return',reason}`。成功 `{code:200,msg}` 无 data。五项反馈必填、退回原因必填、版本匹配、只允许一级原路径审核。逾期后仍可反馈；首次提交时间冻结逾期判断。办结禁止修改/删除，重复通过返回409且不重复计数。
- `/alerts` GET `{code:200,rows,total,summary}`，POST `{person_id,topic,occurred_at,description,source_key?}` 返回 `{code:200,data:{id,status:'pending'}}`；`/{id}` GET详情；`/{id}/verify` POST `{status:'valid|duplicate|invalid',duplicate_of?,invalid_reason?}`。`/alerts/dispatch` POST `{title,items:[{alert_id,dispatch_path:'direct|station',officer_id,requirements,deadline}]}` 返回 `{code:200,data:{id,task_ids,created,existing}}`，重试不会重复创建主任务。时间须带时区。
- `/screen/summary|metrics|snapshot|map|feed` GET `{code:200,data}`；`/screen/details?metric=...` `{code:200,rows,total,state,query}`；共用 topic/all、as_of 和pageNum/pageSize。年度按上海日历，待处置含往年，流水24小时、近一小时滚动60分钟。当前人数排除归档，历史有效预警和审核通过走访保留。零记录 connected/value0，未接入 not_connected/value null，失败由HTTP与错误码表达。只返回脱敏姓名、示意片区和必要时间状态，无电话、地址或反馈正文。
- `GET /audit` 县局业务管理员或系统管理员查看元数据审计。

业务失败HTTP 400/403/404/409及 `{code,msg,message}`；鉴权失败沿用若依 code401。MySQL InnoDB 事务内锁定单行，状态检查、反馈版本、审核和历史原子保存；`yg_alert_task` 唯一主键再次防止重复主任务。演示规模采用 JdbcTemplate + JSON 文档持久化，序列化写锁简化并发正确性，未来扩大吞吐需改为每任务/预警独立锁及结构化索引。

统一浏览器验收 seam 已由 #91 批准，测试由集成 `tests/browser` 驱动三端。构建验证命令如上，完整 A-H 行为需运行实际 MySQL/Redis/HTTPS 三端环境；禁止用Python服务或静态接口替代。
