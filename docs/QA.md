# QA 与验收 · 2026-12-02

## 已通过

| 检查 | 命令 | 结果 |
|---|---|---|
| 核心逻辑 7 项 | `npm test` | 通过 |
| 生成器确定性/排序/断路不重叠 | 同上 | 通过 |
| 跳跃/落地/跳跃截断 | 同上 | 通过 |
| 俯冲通过低网 | 同上 | 通过 |
| 5 个种子的 autopilot ≥180m | 同上 | 通过（实际均 >180m，具体见测试输出） |
| 存档清洗 | 同上 | 通过 |
| 结算只触发一次 | 同上 | 通过 |
| Web 开始/暂停/恢复/明信片/重开 | 浏览器 smoke | 通过 |
| 触摸轻触跳跃 / 下滑俯冲 | 浏览器 smoke + 微信 mock | 通过 |
| 微信 bundle 无 DOM、可启动、可 bake、可输入 | `node tools/test-wechat.mjs` | 通过 |
| 1280×720 / 1000×700 视口重排 | 浏览器 smoke | 通过 |
| Web/WeChat/Desktop 构建 | `npm run build`, `build:wechat`, `build:desktop` | 通过 |
| 桌面真实窗口 | 启动 `release/pelican-road-win32-x64/PelicanRoad.exe` | 通过：`app.ready` → `createWindow` → `ready-to-show`，窗口标题“鹈鹕再上路 · The Pelican, Back on the Road”，画面见 `docs/screenshots/desktop.png` |
| 桌面 launcher | 双击（不带命令行参数） | 通过；5KB 原生启动器把 `--no-sandbox` 传给 `PelicanRoadCore.exe` |
| 微信项目导入模式 | DevTools CLI `open` | 工具以“小程序模式”打开（需要手动新建/导入为小游戏）；bundle 本身已由 mock 跑通 |

## 实测帧/绘制

在远程/headless Chromium 中，系统把 rAF 节流到约 12–25fps；同一帧的 **JS 绘制预算**约为：

- scene：2.8–10ms（取决于场景、粒子、是否首次）
- UI：1.6–7.5ms
- 物理 + 音频 + 输入：通常 <2ms

这不是硬件基准。发布前必须在真实设备（尤其微信 Android 中端机和 60Hz 桌面）再测；`quality` 设置为 low/medium 时，背景 bake 尺寸与 DPR 会明显下降。

## 已知限制（诚实记录）

1. **桌面客户端已在真实窗口运行，但建议从 `PelicanRoad.exe` 启动。** 在中文用户名/远程桌面下，直接把 Electron 核心改名为 exe、且不传 `--no-sandbox` 会触发 Chromium 启动崩溃；我们因此改成“原生启动器 + `PelicanRoadCore.exe`”，并把 userData 指到便携目录的 ASCII 路径。已看到窗口与标题，但尚未做 8 小时连续桌面浸泡测试。
2. **微信真机/开发者工具还没有完成一次正确的“小游戏模式”编译。** DevTools CLI `open` 会把它当成小程序打开（提示缺 `app.json`），这是工具的项目模式选择，不是 bundle 缺文件。正确路径是新建/导入项目时选择 **小游戏**；正式发布前必须在开发者工具里做一次横屏、触摸、前后台和分享验收。我们用真实 bundle + Skia mock 跑过启动、帧循环与触摸。
3. **声音只做了合成图与运行验证，未做听感母带。** 没有音频文件可检查；需要真实设备听一遍，特别是低端手机的小扬声器。
4. **画风是“致敬 + 重写”，不是原片复刻。** 原片仓库未附许可；本作没有复制其代码/素材，视觉母题与叙事关系见 `CREDITS.md`。
5. **桌面包约 268MB（Electron 运行时压缩前）**；这是便携客户端的成本。web/微信极小。

## 手动验收清单（发布前）

- [ ] 桌面真实交互会话：`Play-Pelican.cmd` 能出现窗口，F11 全屏，关掉再开记住窗口大小。
- [ ] 微信开发者工具：导入 `release/wechat`，横屏，触摸跳/俯冲/滑翔，前后台切换自动暂停，分享菜单。
- [ ] 中端 Android / iPhone：low/medium 画质 60fps 感觉，字体不溢出，安全区不被刘海遮挡。
- [ ] 完整骑一局：三心 → 救援 → 顺风 → 日落 → 明信片 → RIDE AGAIN。
- [ ] 静音/音乐/画质设置存续。
- [ ] 弱网/离线：PWA 二次打开可离线进入（首次已缓存）。
