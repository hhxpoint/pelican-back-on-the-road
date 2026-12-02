# 构建与发布

## 环境

- Node.js 20+
- npm（仓库使用 `esbuild` 和 `playwright-core`；测试还需要 `@napi-rs/canvas`）
- Windows 构建桌面端时：本地 Electron 运行时（缓存或解压到 `.electron/`）
- 微信小游戏：微信开发者工具（导入 `release/wechat/`，项目类型选“小游戏”）

```bash
npm install
npm test
```

## Web

```bash
npm run dev            # http://127.0.0.1:5392/web/
npm run build          # dist/
node tools/serve.mjs dist 5393
```

`dist/` 是完整静态站，包含 `index.html`、`app.js`、`site.webmanifest`、`icon.svg`、`sw.js` 和 `.nojekyll`。可以直接放 GitHub Pages / 任意静态托管 / U 盘。

调试参数：

- `?start=1` 自动开始
- `?autoplay=1` 让 bot 驾驶
- `?seed=7` 固定路线
- `?quality=high|medium|low` 覆盖质量
- `?debug=1` 在 `window.__pelican.errors` 里追加帧时间
- `?fresh=1` 重置教学
- `?tutorial=0` 跳过教学

## 微信小游戏

```bash
npm run build:wechat   # release/wechat/
node tools/test-wechat.mjs
```

微信开发者工具 → **新建项目 → 小游戏**（不要用“导入小程序”或直接 CLI `open`，IDE 会把目录误判为小程序并提示缺 `app.json`）→ 目录选 `release/wechat` → AppID 用测试号。`game.json` 已配置横屏；`project.config.json` 使用 `touristappid`，正式发布时换成自己的 AppID。

包体约 153KB（单 `game.js`，无分包、无网络资源），远低于主包限制。

## Windows 桌面

```bash
# 可选：把解压后的 Electron 放到 .electron/
# （build 脚本也会从 %LOCALAPPDATA%\electron\Cache 查找 electron-v33.4.11）
npm run build:desktop  # release/pelican-road-win32-x64/
```

输出是一个**绿色便携目录**：

```
release/pelican-road-win32-x64/
  PelicanRoad.exe        # 原生启动器，双击这个
  PelicanRoadCore.exe    # Electron 运行时（由启动器带 --no-sandbox 启动）
  Play-Pelican.cmd       # 备用启动方式
  README.txt
  PelicanRoadData/       # 首次启动后生成的本机存档/窗口状态
  resources/app/
    main.cjs
    package.json
    dist/                # 与网站完全相同的构建
```

启动器会写 `resources/app/boot.log`，用于定位“窗口没有出现”的情况。F11 切换全屏；不联网。桌面端把 `userData` 放在便携目录下的 ASCII 路径，避开中文用户名导致的 Electron 启动崩溃。首次启动会花几秒烘焙海岸，窗口会先显示加载画面。

## 一键 release

```bash
npm run release
```

产物：

```
release/artifacts/pelican-road-web-1.0.0.zip
release/artifacts/pelican-road-wechat-1.0.0.zip
release/artifacts/pelican-road-win32-x64-1.0.0.zip
release/artifacts/SHA256SUMS.txt
```

`tools/build-release.mjs` 会先跑构建，再打包；发布到 GitHub Release 时保持文件名不变。

## GitHub Pages

当前线上地址：<https://hhxpoint.github.io/pelican-back-on-the-road/>。

发布方式任选：

1. 把 `dist/` 推到 `gh-pages` 分支，仓库 Settings → Pages 选择该分支根目录。
2. 或启用 `.github/workflows/pages.yml`（Actions 构建并部署）。

## 排障

| 现象 | 处理 |
|---|---|
| Web 打开只有加载画 | 看控制台；`window.__pelican.errors`。通常是 canvas 初始化或 WebAudio 被浏览器策略拦截（声音失败不应阻塞游戏） |
| 微信模拟器黑屏 | 确认导入的是 **小游戏**，不是小程序；确认 `game.js` 在根目录；查看控制台 |
| 微信真机没有声音 | 需要首次触摸后再创建 WebAudio；某些基础库不支持 `createWebAudioContext` 时会静音降级 |
| 桌面窗口不出现 | 用 `Play-Pelican.cmd`；查看 `resources/app/boot.log`；远程桌面/无交互桌面可能无法创建 Chromium 窗口 |
| 桌面打包失败 | 设置 `ELECTRON_VERSION=33.4.11` 或把解压后的运行时放到 `.electron/` |

