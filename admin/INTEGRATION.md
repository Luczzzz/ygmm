# 阳光沐苗管理端

基线为原样引入的 RuoYi-Vue3 **v3.9.3**，来源 `/tmp/ruoyi-vue3-check`，上游提交 `2bdbc4b845194759001237fe0a0472509a057e52`。保留上游 `LICENSE`（MIT）、`README.md`、系统用户、部门、角色、字典视图及其 API。未引入上游 `.git`、`node_modules`、`dist` 或日志。业务使用 Vue 3 + Element Plus，新增代码位于 `src/views/business`、`src/api/business.js`、`src/router/business.js`。

## 构建与运行

建议 Node 22 LTS（本机 Node 24.18.0 亦已构建通过）。依赖精确版本及传递依赖保存在 `package-lock.json`：

```sh
cd admin
npm ci
npm run build:prod -- --base=/admin/
# 本地开发，代理到 Java；API_PROXY_TARGET 可改为其它后端地址
API_PROXY_TARGET=http://127.0.0.1:8080 npm run dev -- --host 127.0.0.1
```

产物为 `admin/dist`。Nginx `/admin/` 回退 `/admin/index.html`。页面资源、Vue history base 为 `/admin/`；请求统一 `/api`，Nginx 将 `/api/` 前缀剥离后代理 Java 8080。部署代理负责提供 HTTPS，不应把业务 API 改成 `/admin/api`。

## 路由与权限

| 路径 | 用途 |
| --- | --- |
| `/admin/login` | 真实若依登录；演示标识；不预填默认密码 |
| `/admin/index` | 按角色进入业务首页、系统管理提示或大屏入口 |
| `/admin/business/overview` | 授权范围内待办、待审、分配和清单进度 |
| `/admin/business/persons` | 档案 CRUD、详情及关联预警任务；`?id=档案ID` 可直达详情 |
| `/admin/business/alerts` | 登记、核查、重复关联、无效原因、XLSX 及批次、双路径下发；`?id=预警ID` 可直达详情 |
| `/admin/business/lists` | 清单/单位进度与任务筛选；支持 `list_id,department_id,status,indicator` 查询参数 |
| `/admin/business/tasks/:id` | 分配、转派、签收、反馈、审核和历史 |
| 后端 `/getRouters` 返回的 `/system/*` | 上游用户、部门、角色、字典及相关授权视图 |

县局可维护业务、登记核查与下发；所负责人/民警仅展示服务端授权数据，操作依据服务端 `can_assign/can_transfer/can_sign/can_feedback/can_review`。普通系统管理员不注册业务菜单且直达受限业务路由进入 401；大屏账号仅提供 `/screen/` 只读入口。服务端仍须执行数据范围与每项操作校验。系统菜单通过后端 `/getRouters` 加载，不替换成静态假页面。

## API 契约

- 使用若依 `code:200`，业务层兼容裸对象/数组、`data`、`rows/total`，成功无 `data` 的操作正常完成。错误展示 `message` 或 `msg`。
- `/getInfo` 同时保留上游 `user/roles/permissions` 和顶层 `account`；业务角色使用 `account.role` 的 `system_admin/county_admin/station_lead/officer/screen`。使用同一个若依 token 与登录退出 API。
- `/persons` 保留 snake_case；`topic_categories:{专题:[分类]}` 按专题编辑，同时提交兼容 `topics/categories`。本地范围字段为四个布尔值 `local_household/local_temporary/local_school/provincial_theft`。
- `/persons/template`、`/alerts/template` 返回 `data:{filename,xlsx}`；`/imports/persons`、`/alert-imports` 接收 `{source,xlsx}`（Base64）；批次使用 `/imports`、`/alert-imports`。
- 人员任务 `/task-lists`、预警任务 `/alerts/dispatch` 的 `items` 均提供 `dispatch_path:'direct'|'station'`；到所时 `officer_id:null`。预警仅已核查有效且无主任务可选，重复下发由后端唯一约束及幂等处理。
- 任务动作使用 `/tasks/:id/{assign,transfer,sign,feedback,review}`；审核提交当前 `feedback_id`；转派附 `expected_officer_id`；每次反馈及对应审核、历史从详情返回。

## 验证

已执行 `npm run build:prod -- --base=/admin/`，成功。Impeccable 新增业务视图机械检查结果为空。公共浏览器测试位于 `tests/admin.spec.js`，针对 #91 约定的浏览器入口，连接真实 Java 演示服务；不伪造业务响应。演示默认县局账号 `county`，密码 `Demo123!`，可用 `COUNTY_USER/DEMO_PASSWORD/ADMIN_URL` 覆盖：

```sh
PW_EXECUTABLE_PATH=/home/luc078500/.local/bin/chromium npm run test:e2e
```

跨端 #91 A–H 完整验收由集成验收任务执行。本分支不声称在 Java 服务尚未就绪时通过跨端验收。
