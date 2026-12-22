<p align="center"><strong>简体中文</strong> · <a name="english" href="README.en.md">English</a></p>

<p align="center">
  <a href="https://xiaozilee.github.io/Cityloom/"><img src="docs/brand/cityloom.webp" width="132" height="132" alt="城屿的滨海扭转塔、红拱桥和黄色小车，点图在线试玩"></a>
</p>

<h1 align="center">城屿 Cityloom</h1>

<p align="center">
  <img src="docs/badges/three.svg" alt="Three.js r187">
  <img src="docs/badges/webgl.svg" alt="WebGL 2">
</p>

<p align="center">
  <img src="docs/badges/javascript.svg" alt="JavaScript">
  <img src="docs/badges/html.svg" alt="HTML5">
  <img src="docs/badges/css.svg" alt="CSS">
  <img src="docs/badges/pages.svg" alt="GitHub Pages">
</p>

<p align="center">
  <img src="docs/badges/node.svg" alt="Node.js 24+">
  <img src="docs/badges/vite.svg" alt="Vite 8.4">
  <img src="docs/badges/playwright.svg" alt="Playwright 1.65">
</p>

<p align="center">从一条路到 464 栋楼、8 座桥</p>

<p align="center">
  <a href="https://xiaozilee.github.io/Cityloom/"><img src="docs/brand/play.svg" width="104" height="33" alt="在线试玩"></a>
  <a href="https://github.com/XiaoziLee/Cityloom/archive/refs/heads/master.zip"><img src="docs/brand/download.svg" width="104" height="33" alt="下载 ZIP"></a>
  <a href="#建造演示"><img src="docs/brand/demo.svg" width="104" height="33" alt="建造演示"></a>
</p>

<p align="center">手机和电脑都能玩 · <a href="https://xiaozilee.github.io/Cityloom/city.html">城市夜景</a> · <a href="https://xiaozilee.github.io/Cityloom/street.html#lights-in">坐进副驾</a></p>

<p align="center">
  <a href="https://xiaozilee.github.io/Cityloom/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/brand/metropolis-night.jpg">
      <img width="100%" src="docs/brand/metropolis-day.jpg" alt="新版实机全景，沿着红拱桥可以看到河边的摩天轮和环形塔。点图直接建造">
    </picture>
  </a>
</p>

<p align="center">
  <a href="#开始玩">开始玩</a> · <a href="#坐进副驾">乘车</a> · <a href="docs/streets.md">街景</a> · <a href="#本地开发">开发</a>
</p>

拉一条路穿过河湾，桥就架好了。把临街的公寓拉高几层，给屋顶种上树。等到天黑，坐进一辆路过的小汽车，看刚盖的楼从车窗外掠过。

《城屿》是我和 AI 用 Three.js 做的城市建造沙盘。建筑、车流、行人和水面倒影都在浏览器里实时生成。首页打开的就是短片里的城市，464 栋楼、37 条路和 8 座桥都可以继续改造。

## 开始玩

[在线试玩](https://xiaozilee.github.io/Cityloom/)。手机上用浏览器打开，单指拖动平移，双指捏合缩放、旋转调整视角。画面卡顿时，点左上角的城市名，把画面质量切到「流畅」。

也可以[下载游戏 ZIP](https://github.com/XiaoziLee/Cityloom/archive/refs/heads/master.zip)，解压后用支持 WebGL 2 的浏览器打开下表中的任一文件。游戏已把 Three.js、地图和模型代码打包进每个 HTML 文件。单独保存 `index.html` 就可以离线建造，无需安装 Node.js。

| 在线入口 | 离线文件 | 从这里出发 |
| --- | --- | --- |
| [完整城市](https://xiaozilee.github.io/Cityloom/) | `index.html` | 选中河上的红拱桥，点「沿路穿行」，再试着给桥头的环形塔加层。 |
| [城市夜景](https://xiaozilee.github.io/Cityloom/city.html) | `city.html` | 从夜色中进入同一座城，点选道路坐进副驾。 |
| [街景观察](https://xiaozilee.github.io/Cityloom/street.html) | `街景观察.html` | 暂停、慢放，或在车内外切换视角。这里不会改动你的存档。 |

网页版首页和夜景入口共用新版地图，各自记住镜头。夜景入口每次从夜晚开始。若浏览器中留有旧版进度，点左上角的城市名，用菜单顶部的存档选择框切回原来的首页或大城。切换存档保留各自进度。

想从头开始，点左上角的城市名，选「从空地开始」。选「完整城市」可重新加载片中的初始布局。替换当前地图、清理浏览器或切换设备之前，请先导出要保留的进度。[下载初始地图 JSON](https://xiaozilee.github.io/Cityloom/maps/city.json) 后，可从游戏内的「载入地图」打开。

## 建造演示

在空地上选 **道路 → 林荫大道**，跟着圆点从左下往右上拖。松手后点 **沿街建楼**，看道路两侧的屋顶一栋接一栋升起来。

![浏览器实录，圆点从空地左下方拖出一条林荫大道，点沿街建楼后两侧升起十二栋楼](docs/brand/avenue.webp)

动图录自浏览器，脚本拖出 **42 格** 长的路，一次建起 **12 栋** 楼。点其中一栋，向上拖橙色手柄就能加层。试试把它换成环形塔，再调高扭转幅度。

| 街区示例 | 沿红拱桥步行 |
| :---: | :---: |
| [![街区示例全景，河道把三片街区隔开](docs/yunjin/town.jpg)](docs/yunjin/town.jpg) | [![红拱桥的人行道和远处的摩天轮](docs/yunjin/first-person.jpg)](docs/yunjin/first-person.jpg) |

<details>
<summary><strong>继续造城</strong>　弯道、桥型、塔楼和滨水步道</summary>

![建筑工具栏，缩略图来自游戏模型](docs/palette.jpg)

1. 点左上角的城市名，选择 **从空地开始**。想长期保留旧城，可以先从同一菜单导出地图。
2. 选 **道路**，从陆地拖到陆地，端点靠近已有路段会吸附。选中后，拖两端改走向，拖中点改弯度。河面上会自动架桥，林荫大道和双向街道的较长桥段可以切换拱桥、斜拉桥或平桥。
3. 选 **沿街建楼**，程序会沿路两侧寻找空地，避开已有地块。每栋楼均可改造，整批生成可以一次撤销。
4. 在 **建筑** 里选楼型。沿街点按会把入口朝向街道，也可以自由拖出矩形地基。拖楼身移动，拖橙色手柄升降楼层，拖圆箭头旋转。拖侧边时对侧固定，用面板滑杆时从中心调整。红色预览表示当前位置无法建造，松手会取消这次修改。
5. 选一座环形塔，调 **扭转幅度**，或试试双子楼的高低差和塔楼的退台比例。窗格密度、屋顶和配色也能单独改。
6. 在 **绿地、街景、地标** 里添加树木、长椅、路灯、公交站、球场和摩天轮等。树木、长椅、停车位和路灯可以成排拖放。在河边摆放长椅、路灯或咖啡亭等设施，岸边会自动铺出步道。

![从空地铺出一条大道，沿街生成的楼房可分别调整](docs/avenue.jpg)

[查看完整城市数据](maps/city.json) · [查看六个建造阶段](docs/streets.md#云津市的建造记录)

</details>

## 坐进副驾

在 **完整城市** 点选有小汽车的道路，点 **坐进副驾** 或按 `J`。车会自己跟车、等灯、转弯。拖动画面看向驾驶员，注意他什么时候把视线转向弯道。

[![夜里的街道，前车刹车，中控屏显示速度为零](docs/passenger/follow.jpg)](docs/passenger/follow.jpg)

在 **街景观察** 里选「车灯」，把进度拖到 **4.0 秒**，暂停后切换车内和车外。前车正在左转，你坐的车刚停下，后车也亮起了刹车灯。

| 车内看前车左转 | 同一时刻，从车外看 |
| :---: | :---: |
| [![前车在路口左转，仪表显示车速为零](docs/passenger/start.jpg)](docs/passenger/start.jpg) | [![路口转弯的车辆和车队中的红色刹车灯](docs/passenger/outside.jpg)](docs/passenger/outside.jpg) |

[驾驶员近景](docs/passenger/driver.jpg) · [手机竖屏](docs/passenger/mobile-bridge.jpg) · [街头漫步](docs/streets.md#从云津市的桥头走进街道) · [路口与夜景](docs/streets.md)

## 视角与存档

点左上角的城市名，在 **画面质量** 里切换模式。浏览器会记住选择，切换时保留当前镜头、地图和撤销记录。

| 模式 | 适合场景 |
| --- | --- |
| **自动**（默认） | 日常建造。持续卡顿时逐步降低绘制分辨率，运行稳定后恢复 |
| **流畅** | 在大城市里连续铺路、转动镜头。减少远处细节，关闭实时水面倒影 |
| **精细** | 走近橱窗、沿河看夕阳或给城市拍照。保留更多建筑细节，提高倒影清晰度 |

选一条街，点 **街头漫步** 或按 `G`，沿人行道走一段。按 `L` 切换晴昼、黄昏和夜景。退出漫步或乘车时，会回到之前的建造视角。

<details>
<summary>展开电脑快捷键和手机手势</summary>

高楼遮挡地块时，按 **B** 或点右侧格子按钮。俯视规划用正交投影，楼顶与地基对齐。可以直接铺路、选楼和塑形，再按一次返回立体视角。

| 动作 | 电脑 | 手机 |
| --- | --- | --- |
| 平移 | 选择模式拖空地，或按住空格拖动 | 选择模式单指拖空地 |
| 环绕与俯仰 | 右键拖动，或点右侧环绕按钮后拖动 | 双指旋转或上下拖动，或点环绕按钮后单指拖动 |
| 缩放 | 滚轮，或右侧加减号 | 双指捏合，或加减号 |
| 聚焦对象 | 选中后点聚焦按钮，也可双击 | 选中后点聚焦按钮 |
| 精调 | 按住 Alt 微调并暂时关闭吸附 | 选中后用面板滑杆 |
| 选路后坐进副驾 | J 进入，空格暂停或继续，Esc 退出 | 坐进副驾，拖动环顾，右上角退出 |
| 俯视规划 / 返回全景 | B / H | 右侧格子 / 取景框 |
| 撤销与重做 | Ctrl 或 ⌘ 配合 Z，重做时加 Shift | 顶部箭头 |
| 切换时间 / 拍照 / 环绕漫游 | L / P / F | 右上角太阳、相机和播放按钮 |

键盘 1 至 7 切换工具，按住 Shift 松开鼠标可以连续摆放，R 旋转，Delete 拆除。地图菜单里也有操作指南。

![黄昏时分替换成斜拉桥的主干道](docs/cable.jpg)

</details>

<details>
<summary>保存地图、导入存档和导出照片</summary>

地图自动保存在当前浏览器的本地存储中。城市名、对象参数和编号可以导出为 JSON，换设备时在地图菜单里载入。切换地图会替换本地自动存档。撤销历史只保留在本次打开的页面里，最多 70 步。清理浏览器存储或移动离线文件前，先导出需要的地图。若浏览器禁用本地存储，仍可手动导出。

桌面相机按钮输出无界面 PNG。横屏按 3840 × 2160 渲染，竖屏按 2160 × 3840 渲染。窗口比例不同时会扩展取景范围。触屏设备按当前画布分辨率保存，减少内存占用。右上角的漫游围绕当前视点旋转，选中道路后的沿路穿行跟随所选路段。两种模式都会收起工具栏。

![夜晚的楼顶轮廓灯、桥拱与水面倒影](docs/night.jpg)

</details>

## 本地开发

[Three.js 场景](src/view.js) 通过 WebGL 2 渲染城市。[车灯着色器](src/lighting.js) 根据车辆的位置、朝向和遮挡计算路面的明暗。[构建脚本](build.mjs) 用 Vite 把 JavaScript、样式和地图打包到各自的 HTML 文件中。

在仓库根目录使用 Node.js 24 或更高版本和 npm。构建会重新生成首页、夜景、街景观察和兼容旧版的建造入口。

```sh
npm ci
npm run build
npm test
```

用 `npm run dev` 启动开发预览。安装 Playwright 的 Chromium 后，可运行 `node test/release.mjs` 检查电脑和手机视口下的日夜入口、楼层编辑和存档切换。

v0.12 支持道路建造、楼体塑形、街道交通和自由取景，尚未实现城市经营或全城目的地寻路。

[模拟与限制](docs/development.md#模拟范围) · [手机渲染实测](docs/development.md#手机上怎样控制画面开销) · [测试命令](docs/development.md#本地开发) · [源码导览](docs/development.md#源码导览) · [Three.js 许可](THREE-LICENSE.txt)

---

<p align="center">想在山坡上盖一座小镇？去看看 <a href="https://github.com/XiaoziLee/breezebrook">风起溪湾 · Breezebrook</a></p>
