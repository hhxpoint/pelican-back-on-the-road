# Credits

## 灵感 / 致敬

- **ChetasLua — [The Pelican, Tired of the Road](https://github.com/ChetasLua/pelican-riding-a-bicycle)**
  - 60 秒、1440 帧、全部由 Canvas 2D 与 JavaScript 合成的手绘短片；鹈鹕、红单车、车篮地图、海岸、云、发射塔、落日，以及“基准测试里画错的同类”这些母题。
  - 本作是独立的、可玩的续写/致敬；没有复制该仓库的代码或素材。原仓库未附许可，因此我们在实现上全部重写。
- [fengyiqicoder/awesome-fable-5.2](https://github.com/fengyiqicoder/awesome-fable-5.2)：把原片带入视野的索引。

## 经验参考

- [hhxpoint/toward-dusk](https://github.com/hhxpoint/toward-dusk)：手绘 Three.js 无尽跑酷；公平性测试、三端平台抽象、烘焙/流式、便携 Electron 发布经验。
- [hhxpoint/tanghulu-adventure](https://github.com/hhxpoint/tanghulu-adventure)：Canvas 2D 微信小游戏的最小可靠发布路径。

这些项目是同一作者此前的工作，用作工程经验与平台约束的参考；没有直接粘贴其业务代码。

## 技术

- Canvas 2D、WebAudio、Page Visibility、Pointer Events、Service Worker。
- Electron 33（MIT）。
- esbuild（MIT）。
- Playwright（Apache-2.0）用于截图/smoke。
- `@napi-rs/canvas`（MIT）用于微信 bundle 的 Skia mock 测试。
- 系统衬线/楷体字体（不随包分发字体文件）。

## 许可

本仓库代码与画面：MIT，见 [LICENSE](../LICENSE)。

如果你要商用，请自行确认“鹈鹕骑单车 / 原片角色”相关的形象与商标边界；本项目只提供原创代码与视觉实现。
