# 阳光沐苗 H5

Vue 3 + Vant 4，独立 npm 锁定依赖。手机浏览器任务办理入口，页面显示演示环境标识，只使用虚构数据。

## 构建和运行

Node 22 LTS（至少 22.12；本地 Node 24.18 也已验证）：

```sh
cd h5
npm ci
npm run build
```

生成 `h5/dist`。Nginx 将其复制到 `/h5`，`location /h5/` 使用 `try_files $uri $uri/ /h5/index.html`。Vite base 为 `/h5/`，支持详情地址直接访问及刷新。部署入口默认 `https://localhost:18443/h5/`。

本地开发：`npm run dev`，默认把 `/api` 转发到 `http://127.0.0.1:8080` 并去掉 `/api` 前缀；可用 `H5_API_TARGET` 指定真实 Java 服务地址。仅对保留 `/api` 的 Python 契约服务设置 `H5_API_KEEP_PREFIX=1`。

## 六个产品页面

| 路由（相对 /h5/） | 页面 |
| --- | --- |
| login | 账号密码登录 |
| 空路径 | 工作首页：今日下发、待办、新任务、退回、首次反馈逾期 |
| tasks | 本人工作清单：状态、标记、清单筛选与分页 |
| tasks/:id | 详情、签收、反馈版本、审核意见和办理历史 |
| tasks/:id/feedback | 五项必填反馈、退回原因和上一版预填 |
| profile | 个人信息、修改密码及退出 |

只允许在用 `officer` 角色查看和办理本人任务，其他角色可访问个人中心。前端归属校验仅是额外保护，服务端仍须按相同 scope 校验列表、详情和动作。转派后刷新详情或提交动作会得到后端拒绝。没有定位、照片、审核、转派或独立修改密码页面。

## HTTP 契约

浏览器统一请求同源 `/api`；Nginx 去掉此前缀并转发 Java 根路由。

- `POST /login`：`{username,password}`；顶层 `token,account,environment`。
- `GET /me`：顶层 `account`。仅当该路由不存在时，兼容 `GET /getInfo` 顶层 `account` 或 `user,roles`。
- account 字段沿 Python 契约：`id,username,name,role,role_name,department_id,department,active`；角色用 `officer` 等业务角色字符串。
- `GET /tasks` 返回 `code:200,rows,total`，普通任务详情及字典返回 `code:200,data`。
- `POST /tasks/:id/sign` 和 `/feedback` 返回 `code:200,msg`，无需 `data`。反馈字段为 `handled_at,method,result,content,follow_up`，最后一个必须为布尔值。时间转换为带时区 ISO；退回重提保留上一版时间和内容。
- `PUT /password`：`{current_password,new_password}`；后端使用 BCrypt 并撤销会话。H5 修改成功后清除身份、返回登录。
- `POST /logout` 撤销服务端会话；H5 始终清除本地身份。凭证保存在当前标签页 sessionStorage；受限页面每次导航重新验证身份，401 会清空身份。异步旧请求不应在退出后重新呈现受限信息。
- 同时识别 HTTP 失败和业务码失败，展示 `message/msg`。不使用模板默认 `code:0` 或 `result`。

任务字段、状态、字典及权限以仓库 `docs/task-service.md` 为准。今日任务按浏览器当地日历日的 `created_at` 计算；新任务和逾期使用服务端 `is_new/overdue`，不会以待签收或待审核状态重新推导。

## 浏览器验证

```sh
cd h5
npx playwright install chromium  # 没有可用浏览器时
npm test
# 真实 HTTPS/Java 环境（需要虚构初始化账号，可创建验收任务）：
H5_TEST_URL=https://localhost:18443/h5/ npm test
```

测试通过产品页面操作，不 mock HTTP。默认启动临时 SQLite 的真实 Python 契约服务，测试结束销毁；用公开 API 准备虚构任务并模拟审核人退回。覆盖登录、分页、空清单、签收、五项必填、无 data 操作成功、退回重提及两版历史、跨所详情拒绝、非民警任务入口拒绝、退出和密码变更。远端运行跳过密码修改，避免改变共享演示账号。主规格 A–H 跨端浏览器验收由统一部署环境执行，本目录测试不宣称覆盖后台和大屏联动。

可设置 `H5_CHROMIUM` 指向已安装的 Chromium；缺省使用 Playwright 管理的浏览器。

## 上游与许可

上游：<https://github.com/yulimchen/vue3-h5-template>，`package.json` 版本 **0.9.0**，精确 commit **95816e6001f6039782166c4299e485884d73fab2**。

`upstream/` 保存该 commit 的源码快照（排除 `.git`、`node_modules`、`dist`），用于核对基线与版权。`LICENSE` 和 `upstream/LICENSE` 都是未改写的上游 MIT 许可。部署应保留 `h5/LICENSE`。`upstream/README.md`、原锁文件及原源码保留来源背景；其 mock、演示路由、默认 HTTP 约定、调试和 CDN 插件均未接入本产品构建。实际入口在 `src/`，基于模板的 Vue 启动/路由模式重新接入业务六页，依赖由本目录 `package-lock.json` 独立锁定。

指定候选目录 `/tmp/ygmm-mobile-upstream` 经检查实际是 RuoYi-App（commit 5256b2c…），因此没有将其误认为 H5 模板。正确模板按上述上游精确 commit 获取。第三方 Vue、Vue Router、Vant、Vite 等保留各 npm 分发中的原始许可。
