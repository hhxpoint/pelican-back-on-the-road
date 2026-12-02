# 鹈鹕再上路 · The Pelican, Back on the Road

> 一部可玩的手绘海岸跑酷。为那些没能画完的鹈鹕，再骑一程。

[![Web](https://img.shields.io/badge/PLAY-WEB-e7c777?style=flat-square)](https://hhxpoint.github.io/pelican-back-on-the-road/)
[![Release](https://img.shields.io/badge/RELEASE-v1.0.0-2f6b5f?style=flat-square)](https://github.com/hhxpoint/pelican-back-on-the-road/releases)
[![Canvas 2D](https://img.shields.io/badge/Canvas-2D-ca6a4d?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
[![Three platforms](https://img.shields.io/badge/WEB%20%2F%20WINDOWS%20%2F%20WECHAT-one%20codebase-6b7d8e?style=flat-square)](#three-platforms)

![海岸上的鹈鹕与红色单车](docs/screenshots/title.png)

《鹈鹕再上路》是给 ChetasLua 的短片 [The Pelican, Tired of the Road](https://github.com/ChetasLua/pelican-riding-a-bicycle) 的一封可玩情书：那只会骑单车的鹈鹕，这次离开基准测试的跑道，沿着海岸公路去找那些“没画完”的同类。所有画面、人物、粒子和声音都是运行时用代码画/合成出来的——没有贴图、没有图片素材、没有音频文件。

| 路上 | 日落 | 海岸明信片 |
|---|---|---|
| ![run](docs/screenshots/run.png) | ![sunset](docs/screenshots/sunset.png) | ![postcard](docs/screenshots/postcard.png) |

![Windows 客户端在真实窗口运行](docs/screenshots/desktop.png)

## 玩什么

- **一条会呼吸的海岸公路**：基础操作是跳跃、二次振翅、俯冲和按住滑翔；路、海、云和风一起构成节奏。
- **三次摔倒**：心之羽就是生命。碰撞与断路会让它掉一根；救回一只路边的鹈鹕会补回一根。
- **鱼与顺风**：鱼群是路线提示，也是顺风槽。槽满后自动进入 7 秒 TAILWIND，速度更快、分数更高、障碍被撞碎。
- **把兄弟姐妹带回家**：每 700 米左右，路边会坐着一只“错误的”鹈鹕。经过它，它就会跟在你身后——这是本作的故事线，也是分数倍率。
- **一天会走完**：从午后到金色时刻、日落、蓝调、夜航；天空、海面、灯塔和整片风景会随里程变暗。
- **一张海岸明信片**：本局结束时，游戏会把你最后看到的画面做成一张手写明信片，写下里程、鱼、同行的鹈鹕和分数。

## 操作

| 动作 | 手机 / 微信 | 键盘 |
|---|---|---|
| 跃起 | 轻触屏幕 | `Space` / `↑` / `W` |
| 二段振翅 | 空中再轻触 | 空中再按一次 |
| 滑翔 | 跃起后按住 | 按住 `Space` / `↑` |
| 俯冲 / 下滑 | 向下滑 | `↓` / `S` / `Shift` |
| 暂停 | 右上角暂停 | `P` / `Esc` |
| 重开 | 明信片上的 RIDE AGAIN | `R` |
| 静音 | 标题 / 暂停里的声音按钮 | `M` |

触摸是“意图”而不是裸坐标：轻触会有一小段 58ms 的手势仲裁，所以向下滑不会被误判成跳跃；按住则是滑翔。键盘和触屏共用同一套 `jumpDown / jumpUp / tuck` 意图。

## 三端

| 端 | 形态 | 构建 |
|---|---|---|
| Web | 静态站，可安装 PWA，离线可玩 | `npm run build` → `dist/` |
| Windows | Electron 33 便携客户端，完全离线 | `npm run build:desktop` → `release/pelican-road-win32-x64/` |
| 微信小游戏 | 单文件 `game.js` + `game.json`，横屏 | `npm run build:wechat` → `release/wechat/` |

桌面客户端已在本机真实窗口运行过（窗口标题、bake、ready-to-show、画面截图见 [docs/screenshots/desktop.png](docs/screenshots/desktop.png)）。直接双击 `PelicanRoad.exe` 即可；它是一枚很小的原生启动器，会把 `--no-sandbox` 传给 `PelicanRoadCore.exe`，以兼容旧驱动和无交互桌面。

网页、桌面和微信使用**同一份**核心、渲染器和 UI。平台差异只在 `src/platform/`：

- `web.js`：Pointer Events、键盘、localStorage、WebAudio、Page Visibility。
- `wechat.js`：`wx.createCanvas`、`wx.onTouch*`、`wx.setStorageSync`、`wx.createWebAudioContext`、前后台切换、分享。
- 桌面：直接加载同一份 `dist/`，无 Node 注入，无网络依赖。

## 画面与声音

- 手绘 gouache 工具并不是滤镜：它由 washes、半透明软笔触、干笔触、云朵团块、草地、花朵和手写字母组成，所有静态背景在启动时按三种日光色调预先“画”到离屏 canvas 中（3 个调色 × 4 层），运行时只做多层视差、天气、角色和纸感后期。
- 画面层次：天空 / 云 / 远海与海岬 / 中景田野与大树 / 公路与栅栏 / 鹈鹕单车 / 前景草叶。近景草、海面反光、风、海鸥、尘埃与纸屑是逐帧的，节气与光线是连续的。
- 所有角色都是 cel 画法：两档明暗 + 暖边光 + 会“沸腾”的棕色墨线；鹈鹕有眼神、呼吸、尾羽、围巾、车篮地图和每一个动作的专属姿态。
- 声音是现场合成的 3/4 拍海岸华尔兹：三角波/正弦的钢琴、低音、延迟回声、海浪、海鸥和一套与动作绑定的提示音。没有任何音频文件。

## 快速开始

```bash
npm install
npm test                    # 纯逻辑测试（Node 20+）
npm run dev                 # http://127.0.0.1:5392/web/
npm run build               # 静态站
npm run build:wechat        # 微信小游戏包
npm run build:desktop       # Windows 便携客户端
npm run release             # 三端 + zip + SHA256SUMS
```

开发/调试 URL 参数：`seed`、`start=1`、`autoplay=1`、`quality=low|medium|high`、`debug=1`、`fresh=1`、`tutorial=0`。`window.__pelican` 暴露 `game / scene / ui / audio / save / stats / errors`。

## 测试

```bash
npm test
node tools/test-wechat.mjs   # 用 Skia mock 运行微信包，验证无 DOM、可渲染、可输入
node tools/shot.mjs --url "http://127.0.0.1:5392/web/?seed=7&autoplay=1&start=1" --t 10 --out tmp/run.png
```

测试覆盖：生成器确定性与障碍/断路的合法性、速度曲线、跳跃与落地、俯冲判定、五个种子的 autopilot 生存、存档清洗、唯一结算。视觉验收和真实触屏/帧率见 [docs/QA.md](docs/QA.md)。

## 研究 / 设计文档

- [RESEARCH.md](docs/RESEARCH.md)：对原片源码、手绘画法，以及我此前跑酷工程的深入拆解。
- [GAME_DESIGN.md](docs/GAME_DESIGN.md)：故事、核心循环、关卡、失败、UI、声音。
- [ARCHITECTURE.md](docs/ARCHITECTURE.md)：模块契约、坐标系、渲染顺序、三端边界、性能预算。
- [BUILD.md](docs/BUILD.md)：三端构建、桌面运行时、微信导入、发布。
- [QA.md](docs/QA.md)：已跑过的检查与诚实的限制。
- [CREDITS.md](docs/CREDITS.md)：灵感来源与许可。

## 许可

代码与画面均为本项目原创，MIT 许可。视觉与叙事致敬 ChetasLua 的短片，未复制其代码或素材；详见 [CREDITS.md](docs/CREDITS.md)。
