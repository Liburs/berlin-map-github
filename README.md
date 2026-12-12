# 柏林研学地图

无登录、无 API 密钥的静态交互地图。55009条记录，7353条有直接关联的Commons照片文件线索；其他有Wikidata编号的地点会在打开详情时尝试取得照片。不是多数记录已配图的完成版。

## 发布到GitHub Pages
1. 新建公开仓库，将本项目全部文件上传，保持docs目录结构。大文件建议使用Git上传。
2. Settings → Pages → Build and deployment → Deploy from a branch。
3. 选择main分支、/docs目录，保存。
4. 部署完成后把GitHub给出的https://用户名.github.io/仓库名/地址分享给同学，无需GitHub或ChatGPT登录。

## 本地预览
在docs目录运行静态HTTP服务器，例如 python -m http.server 8000；浏览器访问http://localhost:8000。不要双击index.html，浏览器可能禁止读取本地JSON。

## 数据和图片
OSM快照：2026-07-24；原整理：2026-12-11。并非实时营业信息。区域中心可能不是入口。推荐和公开图层会重复收录同一地点。
地点数据 © OpenStreetMap contributors，ODbL：https://www.openstreetmap.org/copyright 。docs/osm-points.json保留来源数据导出。
图片不打包下载，浏览器向Wikimedia Commons读取缩略图、作者和许可；各图遵守其独立许可。无图片、接口受限或网络失败时会明确提示。
Leaflet与MarkerCluster版权保留在分发文件中。

## 参考
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
