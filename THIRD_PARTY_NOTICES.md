# 第三方、原型与运行时来源

本清单对应当前 Java / Vue / Vant / Compose 交付，不是仅限旧 Python 基线的声明。它记录已识别的主要来源和随包保留位置，**不是完整依赖许可审计、法律意见或对整个项目的重新授权**。实际版本以 `backend/pom.xml`、各模块 `package-lock.json`、`compose.yaml` 和构建产物为准；再分发方仍须核对完整直接/传递依赖与镜像内操作系统组件的条款。

## 业务框架与前端依赖

| 组件 / 来源 | 当前版本及许可 | 仓库证据与保留要求 |
| --- | --- | --- |
| [RuoYi-Vue](https://github.com/yangzongzhuan/RuoYi-Vue) 后端 | 3.9.3，MIT，Copyright (c) 2018 RuoYi；Java 17 / Spring Boot 4.1.2 | [`backend/LICENSE`](backend/LICENSE)、[`backend/UPSTREAM.md`](backend/UPSTREAM.md)；保留源码版权，jar 镜像另带 `/app/notices/ruoyi-LICENSE` |
| [RuoYi-Vue3](https://github.com/yangzongzhuan/RuoYi-Vue3) 管理端 | 3.9.3，MIT，Copyright (c) 2018 RuoYi | [`admin/LICENSE`](admin/LICENSE)、`admin/README.md`；许可复制至 Nginx `/notices/admin-LICENSE` |
| [vue3-h5-template](https://github.com/yulimchen/vue3-h5-template) | 模板 0.9.0，精确 commit **95816e6001f6039782166c4299e485884d73fab2**；MIT，Copyright © 2021 yulimchen | [`h5/LICENSE`](h5/LICENSE)、`h5/upstream/LICENSE`、[`h5/README.md`](h5/README.md) 与 `h5/upstream/` 快照；实际产品入口是 `h5/src/`，不是模板演示/mock。许可复制至 `/notices/h5-LICENSE` |
| Vue / Vue Router | MIT；管理端 Vue 3.5.46 / Router 4.6.5，H5 Vue 3.5.24 / Router 4.6.3 | `admin/package-lock.json`、`h5/package-lock.json` 与对应 npm 包 LICENSE；打包分发须保留适用版权和许可 |
| Vant | 4.9.21，MIT | `h5/package-lock.json` 与 npm `vant` 包 LICENSE |
| Element Plus / icons-vue | 2.14.4 / 2.3.2，MIT | `admin/package-lock.json` 与对应 npm 包 LICENSE |

Nginx 还发布 `/notices/backend-LICENSE` 和 `/notices/THIRD_PARTY_NOTICES.md`。框架 MIT 不覆盖其所有依赖；当前 Dockerfile 复制这些顶层许可不等于已汇总所有 npm/Maven 传递依赖声明。管理端还声明了 ECharts **6.1.0**（Apache-2.0），与下述大屏离线 **5.5.0** 是不同构建来源，不能混用版本记录。

## 大屏离线运行时

精确来源和 SHA-256 见 [`web/vendor/README.md`](web/vendor/README.md)。这些运行时代码已实际随源码交付，不能再声称“未包含 ECharts / Leaflet”。

| 组件 | 许可和仓库文件 | 容器静态发布位置 |
| --- | --- | --- |
| Apache ECharts **5.5.0** | Apache License 2.0；[`web/vendor/echarts-5.5.0/LICENSE`](web/vendor/echarts-5.5.0/LICENSE)、[`NOTICE`](web/vendor/echarts-5.5.0/NOTICE)；NOTICE 保留 Apache Software Foundation 声明 | `/assets/vendor/echarts-5.5.0/`，包含 `echarts.min.js`、LICENSE、NOTICE、licenses/ |
| ECharts 随附 d3 声明 | BSD-3-Clause，Copyright 2010–2016 Mike Bostock；[`web/vendor/echarts-5.5.0/licenses/LICENSE-d3`](web/vendor/echarts-5.5.0/licenses/LICENSE-d3) | `/assets/vendor/echarts-5.5.0/licenses/LICENSE-d3` |
| Leaflet **1.9.4** | BSD-2-Clause，Volodymyr Agafonkin / CloudMade；[`web/vendor/leaflet-1.9.4/LICENSE`](web/vendor/leaflet-1.9.4/LICENSE) | `/assets/vendor/leaflet-1.9.4/`，含 JS、CSS、source map、images/ 与 LICENSE |

`deploy/nginx.Dockerfile` 复制完整 `web/vendor/`，不在容器启动时从 CDN 下载库。更新库时必须同时更新适用的 LICENSE、NOTICE、第三方声明与哈希。

## 大屏原型与地图资产

`web/screen.html` 在提交 `96570008f985077c32a05534f9d59c8c763325dc` 中从用户提供的静态大屏原型复制并适配，蓝色布局、四专题、动画等延续其设计；适配在 `web/screen.css`、`web/screen.js`。没有把原型提供者的权利归为本项目所有。

仓库尚无随原型提供的可识别作者或完整 LICENSE/NOTICE，**原型来源与对外再分发授权仍待项目负责人核实**。不能据“用户提供”声称原型开源或可自由再分发。对外发布前应补齐授权并随包保留要求的声明。

`web/screen-map.svg` 为本项目虚构片区示意，后端片区坐标不代表个人位置；不包含真实地图数据或外部地图瓦片。Leaflet 用来呈现本地示意图，并不因此取得任何外部地图供应商授权。CSS 字体名为系统字体回退；没有据此打包字体二进制或授予字体分发权。

## Java jar 依赖与镜像责任

`backend/ruoyi-admin/target/ruoyi-admin.jar` 是实际 Maven 构建的若依/Spring Boot 应用，不是 Python 代理。主要依赖来源包括 Spring Boot/Spring Framework/Spring Security、MyBatis、Druid、PageHelper、Fastjson2、Apache POI、Quartz、JJWT，以及 MySQL Connector/J 等；具体版本与传递依赖由 Maven 解析。Spring、MyBatis、POI 等主要项目采用 Apache-2.0，但**不能据此把整个 jar 统称 Apache-2.0 或 MIT**；尤其 Connector/J 的 GPLv2 与上游附加许可条件需按实际包核对。分发须保留 jar 内已有 `META-INF/LICENSE*` / `NOTICE*`，并核对嵌套 jar、其他组件及其来源/义务，必要时补充随包许可材料。

当前 `compose.yaml` / Dockerfile 使用：

| 镜像 | 主要许可注意事项 |
| --- | --- |
| `mysql:8.4.3` | MySQL Community Server 为 GPLv2；镜像内客户端、库及系统包各有条款，需核对对应来源、许可和适用源码提供义务 |
| `redis:7.4.1-alpine` | **本次实际选用 Redis 7.4.1，按 RSALv2 / SSPLv1 双许可提供**，使用者须选择并遵守适用条款；不能称该版本为 BSD/MIT 或 OSI 开源许可，也不能借用后续版本的许可描述本镜像 |
| `nginx:1.27.3-alpine` | Nginx 的 BSD 类许可及镜像附带第三方组件声明；Alpine 系统包许可单独核对 |
| `eclipse-temurin:17-jre-jammy` | OpenJDK 主要为 GPLv2 with Classpath Exception，另有第三方声明；Jammy 系统包不统一采用 Java 许可 |

本清单不改变这些镜像或组件的许可。打包/再分发镜像者负责保留各镜像原有声明，核对实际 tag/digest、软件清单、源码提供或其他义务；固定 tag 并不等于锁定 digest，也不构成完整审计。Redis 许可原文应以该版本上游 [7.4.1 LICENSE](https://github.com/redis/redis/blob/7.4.1/LICENSE.txt) 为准。上云、托管或对外分发前还须重新评估服务形态、原型授权与依赖合规，不能将本地演示说明当作上线许可。

## 旧 Python / SQLite 基线（legacy）

根目录 Python 文件仍保留，但 Compose 不使用或捆绑该服务。历史运行方法见 [`docs/local-demo.md`](docs/local-demo.md)。该基线使用 Python 3.10+ 标准库，无 pip 依赖；CPython 遵循 PSF License Version 2 及发行版附带历史/第三方声明（[官方许可](https://docs.python.org/3/license.html)）。SQLite 核心上游声明为 public domain（[来源](https://www.sqlite.org/copyright.html)），Python 扩展包装和发行版仍有各自条款。这里的历史说明不适用于 Java 使用的 POI 等当前依赖。

仓库根目录未提供整体项目 LICENSE；本说明不替项目选择整体许可证，也不授予未确认的版权或再分发权。模块上游许可原文不得被本清单取代。
