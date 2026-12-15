# 第三方、原型与运行时来源

此文件记录当前 Python 演示基线的来源与许可状态，不授予未确认的版权或再分发权。后续 Java/Vue/Vant 构建产物须保留其实际使用版本的上游 LICENSE、NOTICE 和依赖声明。

## 大屏原型与资产

`web/screen.html` 在提交 `96570008f985077c32a05534f9d59c8c763325dc` 中从用户提供的静态大屏原型复制并适配；原型布局、蓝色配色、动画、内联图形及字体回退声明保留。适配样式在 `web/screen.css`，数据接入在 `web/screen.js`，服务说明见 `docs/screen-service.md`。本次没有删除或替换适用的现有资产、版权或许可声明。

仓库当前没有随该原型提供可识别的作者、原型文件名或 LICENSE/NOTICE，不能据此声称原型开源、原创或可自由再分发。原型提供者/项目负责人仍需补充来源与适用授权；对外分发前应核实并原样随包携带其要求的声明。大屏本地 SVG 虚构片区示意及后端片区坐标由本项目 T05 实现，不包含第三方地图瓦片，不调用 AMap/CDN。字体名只是系统字体回退列表，没有打包字体二进制，也不代表获得这些字体的分发授权。

## Python、标准库与 SQLite

Python 基线使用 Python 3.10+ 标准库，没有 pip 依赖；XLSX 基于 `zipfile` 和 `xml.etree.ElementTree`，并非引入第三方 Excel 库。使用标准库不意味着这些组件的版权属于本项目。

- Python / CPython：Python Software Foundation License Version 2 及发行版附带历史许可、第三方组件声明。官方许可入口：https://docs.python.org/3/license.html 。使用操作系统安装的 Python 时保留该发行版自身许可；若未来随包捆绑解释器，须附带对应版本完整 LICENSE 和第三方声明。
- SQLite：本地数据库通过标准库 `sqlite3` 使用；SQLite 上游核心声明为 public domain，来源：https://www.sqlite.org/copyright.html 。Python 扩展包装和发行版仍遵循其各自附带条款。
- 当前交付源码不捆绑 CPython、SQLite 二进制，也不包含 RuoYi、Vue、Vant、ECharts 或 Leaflet 的第三方运行时代码。规格提到某组件不代表本基线已引入或获得其许可。

仓库未见项目整体 LICENSE；本说明不替项目选择许可证。后续实际引入的框架、容器镜像和依赖必须按真实来源补充许可材料，不把本地示意地图的作者说明扩展为整个原型的授权证明。

## 目标栈打包时保留的声明

T06 的 Dockerfile 在构建实际迁移分支时，保留 `backend/LICENSE`（RuoYi 后端）、`admin/LICENSE`（管理端）和 `h5/LICENSE`（H5 项目及其上游说明）。Nginx 同时发布这些文件于 `/notices/`，大屏 `web/vendor/` 整目录（含其中的许可证）复制到 `/assets/vendor/`。各迁移模块的实际作者、来源、版本和第三方要求以各自文件及锁文件为准，不能用本文件取代上游原文。

运行时镜像使用 MySQL 8.4.3、Redis 7.4.1、Nginx 1.27.3 和 Eclipse Temurin 17 JRE Jammy；镜像中原有许可文件不被删除。这些组件分别有自己的许可条件（尤其 MySQL/Redis/Java 运行时并非统一 MIT），发行镜像时须保留对应镜像与上游声明。T06 不把所有依赖重新授予同一种许可证。构建依赖由 Maven/npm 解析并由各模块锁定；完整依赖许可核对及大屏原型来源待确认事项仍须追踪。
