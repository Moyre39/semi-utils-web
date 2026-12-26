# Semi-Utils Next

Web 版本 0.2.0-next.1。浏览器本地导入、解析 EXIF、预览和导出。开发目录为 web，静态站点目录为 web/dist。本地测试服务使用 4174 端口，与上一版分开。

## 源码基线

本次提供的 semi-utils-build1521.zip 以 main.py、config.yaml、init.py 和 entity/image_processor.py 定义处理顺序及布局。压缩包注释为 2f0915465b9a2be780235f24e4b20dc43f65e8b0，SHA-256 为 ee6291c3f210cf9dc6061fad15a34c48a2c2b0434ae16ba43e0b815bb40db8ed。以上标识来自本地快照，未比较远端提交历史。

Web 基础来自上一版以 semi-utils-main.zip（2.1.5）开发的静态应用，沿用其经确认的品牌图片、预览修复、离线缓存、导出和文件队列。Next 使用独立的设置键与缓存命名。原项目归属及分发许可见 LICENSE 和 THIRD_PARTY_NOTICES.md。

## 布局与差异

模板菜单按来源分组。Build 1521 包含浅底和黑红底的左、右 Logo 布局、自定义双栏、Shot on 简洁、方框、柔焦背景、柔焦背景与白框、纯色边框，共十种。上一版的七套模板仍可使用。

默认选用右侧 Logo 布局，白边为照片短边的 3%，优先显示实际焦距。五个双栏模板共用左上、左下、右上、右下的字段和文字。自定义双栏还可调整各位置的颜色和字重。可选阴影、保持原图比例及等效焦距。网页每次打开默认使用系统字体。右侧的“下载并应用字体”从本站按需加载约 14.6 MB 的原版字体，双栏使用普惠体 2.0 Light 与 Bold，Shot on 使用 Roboto Regular 与 Medium。离线预缓存跳过这些字体；启用后预览和导出同步更新。双栏按实际文字宽度从右边缘回排，Apple 图案在原位置居中缩至 65%。浏览器版使用 Canvas，背景柔化、阴影、文字宽度和舍入可能与 Pillow 不同。对照依据为配置和处理器源码，目前没有 build1521 桌面版的逐像素比对记录。GPS 默认禁用；桌面命令行、服务器文件路径、YAML 文件导入及视频脚本不在此版本中。

## 开发和部署

在 web 内执行 `npm ci` 与 `npm run dev`。执行 `npm run build` 生成静态包，并将 dist 全部内容上传到 HTTPS 静态站点根目录或独立子路径（例如 /next/）。保留尾部斜杠，允许读取 index.html、assets、sw.js、licenses.html 和 manifest.webmanifest。服务器只需提供文件。入口和 sw.js 建议使用 no-cache，带指纹的 assets 可长期缓存。

在 web 内执行 `npm run lint`、`npm test`。端到端测试读取生产构建，可用 `python -m http.server 4174 --bind 127.0.0.1 --directory dist` 提供静态文件，另开终端执行 `npm run test:e2e`。项目使用系统 Chrome 和与 Playwright 版本匹配的 Firefox、WebKit。测试采用合成照片。
