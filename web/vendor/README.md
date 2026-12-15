# 大屏离线运行时依赖

来源：npm 官方发布包，使用 `npm pack echarts@5.5.0` 和 `npm pack leaflet@1.9.4` 精确取得，未修改运行时文件。页面不请求 CDN、远程地图或瓦片服务。

- Apache ECharts 5.5.0：`echarts-5.5.0/echarts.min.js`；保留包内 LICENSE、NOTICE 和 licenses/ 第三方声明。
- Leaflet 1.9.4：`leaflet-1.9.4/leaflet.js`、CSS、source map 和 images/；保留 BSD-2-Clause LICENSE。
- `../screen-map.svg` 为本项目原创虚构片区示意，不含第三方地图数据，不表示实际地理或人员位置。

更新时从对应精确版本 npm 包重新复制 dist 与许可文件。当前文件 SHA-256：

```text
42f8329d989b6f6539dd2b15bbdf0d82025762ac112fbb60dc57b27d7bcf3946  echarts-5.5.0/echarts.min.js
db49d009c841f5ca34a888c96511ae936fd9f5533e90d8b2c4d57596f4e5641a  leaflet-1.9.4/leaflet.js
a7837102824184820dfa198d1ebcd109ff6d0ff9a2672a074b9a1b4d147d04c6  leaflet-1.9.4/leaflet.css
```
