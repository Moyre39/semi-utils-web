# Semi-Utils · 照片水印

> 本项目的 Web 版由 AI 辅助开发，AI 参与了代码编写、测试和文档撰写。

**[在线使用 Semi-Utils](https://m0ye.cn/tool/semi-utils-web/)** · [下载静态部署包](https://github.com/Moyre39/semi-utils-web/releases/latest)

在浏览器里给照片加上镜头、机身、焦距、光圈、快门和 ISO。拖入照片，选择模板，预览后单张导出或批量下载 ZIP。照片和 EXIF 都在本机处理，部署只需要静态文件托管。

这是 [leslievan / Semi-Utils](https://github.com/leslievan/semi-utils) 的社区 Web 移植版，由 [Moyre39](https://github.com/Moyre39) 维护。原项目的照片布局和参数处理在浏览器中用 Vue、TypeScript 和 Canvas 重新实现。

## 五分钟部署

已有静态服务器时，可直接从 [最新 Release](https://github.com/Moyre39/semi-utils-web/releases/latest) 的 **Assets** 下载文件名以 `-dist.zip` 结尾的部署包。解压后将 `index.html` 和同级文件、目录一起上传到 HTTPS 站点，即可跳过本地构建。GitHub 自动生成的 `Source code` 压缩包用于从源码构建。

准备 Git、Node.js 24 和随附的 npm。在终端执行以下命令。

```sh
git clone https://github.com/Moyre39/semi-utils-web.git
cd semi-utils-web/web
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

打开 [本地预览](http://127.0.0.1:4174/)，拖入一张相机原片并试着导出。按 Ctrl+C 停止预览。也可以在 GitHub 上选择 **Code → Download ZIP**，解压并进入其中的 `web` 目录，从 `npm ci` 开始执行。

**上线只需上传 `web/dist/` 里的全部内容。** 让 `index.html` 直接位于目标网址对应的目录。服务器只需提供 HTTPS 静态文件，构建完成后无需运行 Node.js、Python、数据库或 ExifTool。

### 方式一 · 从 Git 仓库自动构建

在静态托管平台导入仓库，选择 `main` 分支。下面两行任选一行，取决于平台是否支持设置项目根目录。

| 项目根目录 | 构建命令 | 发布目录 |
| --- | --- | --- |
| `web` | `npm ci && npm run build` | `dist` |
| 仓库根目录 | `npm --prefix web ci && npm --prefix web run build` | `web/dist` |

构建环境选择 Node.js 24。应用无需 API 密钥或环境变量。若平台有单独的安装步骤，在安装阶段执行表中 `&&` 前的命令，构建阶段执行后半段。

### 方式二 · 上传到自己的静态服务器

例如，已有 HTTPS 站点的根目录为 `/var/www/html`，希望通过 `https://example.com/photo/` 访问，在服务器上将文件放成下面的结构。

```text
/var/www/html/photo/
├── index.html
├── assets/
├── licenses.html
├── manifest.webmanifest
└── sw.js
```

资源使用相对路径，部署到根目录或子目录都可以。给子目录网址保留结尾的斜杠。使用 Nginx 时，可在已有的 HTTPS `server` 块内加入下面的配置，站点需已加载常用 MIME 类型映射。

```nginx
location /photo/ {
    root /var/www/html;
    index index.html;
    try_files $uri $uri/ =404;
    add_header Cache-Control "no-cache";
}
```

更新时重新构建，先上传带文件指纹的 `assets/`，再更新入口和 `sw.js`。保留上一版资源直到旧页面关闭。首次访问成功并完成缓存后，支持 Service Worker 的浏览器可以离线使用主要功能。

## 使用提示

- **图片和模板**　支持 JPEG、PNG、WebP。1.1 提供十款模板，包括经典双栏、黑红双栏、Shot on、方框和柔焦背景。1.0 保留七款早期模板。五款 1.1 双栏模板共用四个文字位置。
- **焦距和品牌**　1.1 默认显示实际焦距，也可优先使用 35 mm 等效焦距。品牌图案支持自动识别和手动选择。缺少拍摄信息时，优先检查照片是否经过社交平台压缩。
- **字体**　默认使用系统字体。点击「下载并应用字体」才会从本站加载约 14.6 MB 的普惠体和 Roboto。刷新页面后需要重新启用。首次启用需要联网。
- **导出和隐私**　输出文件会重新编码并移除原始 EXIF 和 GPS，已经画在照片上的信息仍然可见。浏览器编码可能改变色彩配置。WebP 导出取决于浏览器支持。

## 部署排查

| 现象 | 检查方法 |
| --- | --- |
| 页面空白或资源 404 | 核对发布目录和结尾斜杠。直接访问构建后的 JS 文件，应返回脚本内容。请通过 HTTP 服务预览，避免双击 HTML。 |
| 本机正常，局域网 IP 打开后无法导入 | 使用 HTTPS。页面依赖安全上下文中的 `crypto.randomUUID()`，本机开发可用 `127.0.0.1`。 |
| 更新后仍显示旧版 | 关闭该站点的所有标签页再打开，检查 CDN 对 `index.html` 和 `sw.js` 的缓存策略。 |
| 字体下载失败 | 检查 `assets/` 下的 OTF、TTF 能否访问，避免将缺失资源重定向到首页。 |
| 大图导出失败 | 输入上限为 120 MiB、6000 万像素。输出最长边上限为 16384 像素，总计最多 6400 万像素。可减少留白或换用其他模板。 |

## 开发与测试

以下命令均在 `web/` 中执行。依赖版本由 `package-lock.json` 锁定。

```sh
npm run dev
```

提交前运行检查。

```sh
npm run lint
npm test
npm run build
```

端到端测试使用已安装的 Google Chrome 和 Playwright 的 Firefox、WebKit。首次运行可执行 `npx playwright install firefox webkit` 下载浏览器。保持上文的 4174 端口预览服务运行，在另一个终端进入 `web/` 并执行 `npm run test:e2e`。测试使用合成照片。

## 来源与许可

本仓库的 Web 代码按 [Apache License 2.0](LICENSE) 发布。1.1 布局参考上游 build1521 快照（`2f0915465b9a2be780235f24e4b20dc43f65e8b0`），1.0 布局参考上游 2.1.5。浏览器版增加了本地文件队列、实时预览、按需字体、离线缓存和 ZIP 导出。Canvas 渲染与桌面版 Pillow 的字形测量、阴影和模糊可能略有差别。

分发源码或构建结果时，请随附 Apache 2.0 全文，保留适用的版权和署名，并在修改过的上游文件中显著标明修改。部署本项目时请保留页脚的「许可与署名」入口及 [licenses.html](web/public/licenses.html)，构建会自动复制该页。

第三方库、字体和品牌标识各有其权利归属。项目代码许可不授予商标使用权。另行提取、再分发素材或用于其他产品前，请核对相应授权。详见 [第三方声明](THIRD_PARTY_NOTICES.md)。
