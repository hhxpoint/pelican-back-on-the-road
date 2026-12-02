# 工程架构 · Architecture

> 一份合同：模块之间只通过下面这些接口说话。改合同就同步改这里。

## 0. 一句话

一个 16:9 的 Canvas 2D 手绘跑步舞台，核心逻辑不碰 DOM；静态海岸按三种日光色调烘焙，动态角色/草/云影/鱼逐帧绘制；web、Electron、微信小游戏共用同一份代码，只在 `src/platform/` 分叉。

## 1. 目录

```
src/
  app.js               装配：platform + game + scene + ui + audio + input
  core/
    config.js          设计常量和可玩参数
    math.js            数学 / 种子随机 / 噪声
    track.js           海岸、短语生成、鱼、救援、道具
    game.js            120Hz 物理、碰撞、计分、顺风、结算
    save.js            带清洗的本地存档
    events.js          同步事件总线
    bot.js             autopilot（测试与截图）
  render/
    palette.js         四色时间调色板 + 烘焙三键
    paint.js           gouache 工具、三张背景层、云、纹理
    scene.js           视口、多层视差、光、烘焙队列、后期
    hero.js            鹈鹕 + 单车 rig、跟随者、路边同类
    props.js           障碍、鱼、救生篮、路牌
    effects.js         尘、羽毛、纸屑、水花、风、萤火
  ui.js                手写字母、HUD、标题、暂停、明信片
  input.js             触屏/键盘意图仲裁
  audio/audio.js       WebAudio 合成
  platform/web.js      DOM / Pointer / WebAudio / localStorage
  platform/wechat.js   wx canvas / touch / storage / web audio
web/                   HTML/CSS/PWA 外壳
wechat/                小游戏入口
desktop/               Electron 外壳与便携启动器
tools/                 构建、服务器、截图、微信 mock、发布
tests/                 Node 测试
```

## 2. 坐标与时序

- 16:9 设计坐标：`VW=1280`, `VH=720`。
- 世界距离 `s` 为米；屏幕 `x = 390.4 + (s - player.s) * 74`；`pxPerM=74`。
- 地面：`groundScreen(s) = 566 + (roadProfile(s) - camGround) * 74`。
- 主角固定在屏幕 30.5% 处；摄像机不是自由相机，而是“把路和角色稳定在一个电影构图中”。
- 物理固定 120Hz，`game.update(dt)` 累积并分步；渲染使用当前状态。碰撞/输入缓冲/计时都在固定步内，因此 30/60/120fps 的行为一致。
- `y` 是相对地面的高度（米）；断路时不吸附，落入后进入 `falling`，计时后由翅膀救回。

## 3. 数据流

```
platform input ──> InputRouter ──> Game.action()
                                      │
                                      ├─> Game.events ──> UI / Audio / Effects
                                      │
                                     Game.update() ──> Track.ensure/prune ──> Scene.render()
                                                                               │
                                                                               ├─> UI.draw()
                                                                               └─> postcard snapshot
```

- 事件（`jump / flap / land / fish / rescue / crash / day / flow_start / over`）是唯一跨模块通信方式；渲染不读 UI，UI 不改物理。
- 场景只读 `game.r`、`game.track`、`game.result`。

## 4. 生成器

`Track` 是纯确定性的：

- 开头 0–190m 手工短语：原木、断路、渔网，逐步教学。
- 之后按 `difficultyAt(s)` 从短语库加权重采样；每个短语内部有明确的跳跃/俯冲/滑翔语法和间隔；短语之间插入 16–46m 的呼吸。
- 每个种子永远生成同一条路；`ensure(s+320)` 提前生成，`markPassed` 标记，`prune` 只在长跑中清理。
- 鱼通常沿“可行线”摆放：跳障碍的上方弧线、俯冲下方的低线、断路的抛物线。
- 测试保证：障碍/断路不重叠、排序、救援间隔 >300m、autopilot 至少能跑 180m。

## 5. 烘焙与渲染

启动时 `Scene.bakeStep()` 按 12 个 job 分帧绘制：

| 层 | 宽度 | 高度 | 说明 |
|---|---|---|---|
| clouds | 1280–1920 | 400 | 云；左右留空，不切边 |
| far | 1280–1920 | 460 | 海、海岬岛、城镇、灯塔、发射塔 |
| mid | 1280–1920 | 440 | 三层田、树、羊、花、田垄 |
| fore | 1280–1920 | 300 | 低草、花、两侧框景 |

每层在 GOLDEN/SUNSET/DUSK 三套调色上各 bake 一份；运行时按 `dayT` 做两层交叉淡化，并用 night overlay 把日落推进到夜航。

绘制顺序：

```
sky → stars → sun → clouds → far → sea glints → gulls → mid
→ live large trees → fence → gaps → road → road grass → fore
→ props/obstacles/rescues/pickups → followers → hero → front grass
→ effects → atmosphere → paper/grain/vignette
→ UI
```

- 层绘制用 `_blitVisible(canvas, offset, y)` 只绘制可见的 1280px，不画整张 1920px。
- 纸纹/颗粒/暗角是预生成纹理，`multiply/overlay` 合成，低成本统一画面。
- 动态大树在 `_drawMid` 里运行时画，能越过烘焙层上边界，制造真正的中景框。

## 6. 三端边界

`platform` 合同：

```
name, canvas, mobile, params
now(), raf(), size(), safeArea()
storage.get/set
createCanvas(w,h)
onPointer({down,move,up,cancel})
onKey(fn)   // web only, optional
onVisibility(fn)
vibrate(ms), audioContext(), ready(), log(), share()
```

- Web: DOM/Pointer/Keyboard/localStorage/AudioContext。
- 微信: `wx.createCanvas` / `wx.onTouch*` / `wx.getStorageSync` / `wx.createWebAudioContext` / `wx.onShow/Hide`。无 DOM。
- Electron: 直接加载 `dist/index.html`，`contextIsolation:true`、`nodeIntegration:false`、`sandbox:true`；启动器 `Play-Pelican.cmd` 额外加 `--no-sandbox`，兼容旧驱动/远程桌面。

## 7. 性能预算

| 项 | 目标 |
|---|---|
| 物理 | 120Hz，每步 O(可见障碍) |
| 绘制 | 桌面 < 8ms / 手机 < 12ms（JS 侧） |
| DPR | high 1.75 / medium 1.4 / low 1.25（再乘 CSS scale） |
| 烘焙 | 启动分帧，每帧最多 34–160ms 工作量，有进度 |
| 颗粒/纸 | 一张/帧；不生成新 canvas |
| 内存 | 背景离屏层 + 纹理 < 80MB（高质量），低质量 < 30MB |

实际测试环境（远程桌面/headless Chromium）的 rAF 会被系统节流，不能当作真实设备帧率；`docs/QA.md` 记录的是诚实的限制。

## 8. 测试与发布

- `npm test`：纯 Node，无 DOM。
- `tools/test-wechat.mjs`：Skia mock 的 `wx`，加载真实微信 bundle，验证 bake、开局、触摸（俯冲/跳跃）与错误。
- `tools/shot.mjs`：headless Chromium 截图 + 统计。
- `tools/build-web.mjs` → `dist/`；`build-wechat.mjs` → `release/wechat/`；`build-desktop.mjs` → `release/pelican-road-win32-x64/`；`build-release.mjs` → zip + `SHA256SUMS.txt`。
