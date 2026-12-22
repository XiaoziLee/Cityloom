<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong></p>

<p align="center">
  <a href="https://xiaozilee.github.io/Cityloom/"><img src="docs/brand/cityloom.webp" width="132" height="132" alt="Cityloom icon with a twisting tower, a red arch bridge and a yellow car. Click to play."></a>
</p>

<h1 align="center">Cityloom</h1>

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

<p align="center">Start with one road or reshape a city of 464 buildings and eight bridges.</p>

<p align="center">
  <a href="https://xiaozilee.github.io/Cityloom/"><img src="docs/brand/play-en.svg" width="104" height="33" alt="Play now"></a>
  <a href="https://github.com/XiaoziLee/Cityloom/archive/refs/heads/master.zip"><img src="docs/brand/download-en.svg" width="104" height="33" alt="Get ZIP"></a>
  <a href="#build-a-street"><img src="docs/brand/demo-en.svg" width="104" height="33" alt="Demo"></a>
</p>

<p align="center">Desktop or mobile · <a href="https://xiaozilee.github.io/Cityloom/city.html">Night view</a> · <a href="https://xiaozilee.github.io/Cityloom/street.html#lights-in">Ride along</a></p>

<p align="center">
  <a href="https://xiaozilee.github.io/Cityloom/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/brand/metropolis-night.jpg">
      <img width="100%" src="docs/brand/metropolis-day.jpg" alt="Follow the red bridge to the Ferris wheel and the twisting towers. Click the in-game panorama to play.">
    </picture>
  </a>
</p>

<p align="center">
  <a href="#getting-started">Start</a> · <a href="#ride-through-the-city">Ride along</a> · <a href="#controls-and-saves">Controls</a> · <a href="#development">Develop</a>
</p>

Drag a road across the inlet and a bridge rises between the banks. Add a few floors to the apartments along the road and plant a rooftop garden. After dark, ride in a passing car and watch your new buildings go by.

I built Cityloom (城屿) with AI and Three.js. The browser renders the city, traffic, pedestrians and reflections in real time. [Open the city from the video](https://xiaozilee.github.io/Cityloom/) to edit its **464 buildings, 37 roads and eight bridges**.

## Getting started

[Play in your browser](https://xiaozilee.github.io/Cityloom/). On a phone, drag with one finger to pan, pinch to zoom and twist two fingers to orbit. If the city feels sluggish, tap the city name at the top left and select **流畅** (performance). The interface is in Chinese, so this guide includes the labels you’ll see on screen.

To play offline, [download the ZIP](https://github.com/XiaoziLee/Cityloom/archive/refs/heads/master.zip), extract it and open any of the files below in a WebGL 2 browser. Each HTML file includes Three.js, the map and the code that generates the models. You can build offline with just `index.html`. Node.js is only needed for development.

| Play online | Offline file | Try this |
| --- | --- | --- |
| [Full city](https://xiaozilee.github.io/Cityloom/) | `index.html` | Select the red arch bridge and tap **沿路穿行** (follow the road). Then add floors to the round tower by the bridge. |
| [City at night](https://xiaozilee.github.io/Cityloom/city.html) | `city.html` | Enter the same city after dark. Pick a road and ride in a car. |
| [Street scenes](https://xiaozilee.github.io/Cityloom/street.html) | `街景观察.html` | Pause, slow down or switch between interior and exterior views. Exploring these scenes leaves your saved city untouched. |

The first two online links share a saved map but remember separate camera positions. The night link always starts after dark. If this browser has saves from earlier releases, click the city name and use the selector at the top of the menu to switch between them. Each save keeps its own progress.

To start fresh, click the city name and choose **从空地开始** (empty site). Use **完整城市** (full city) to reload the layout from the video. Export any work you want to keep before replacing the current map, clearing browser data or switching devices. You can also [download the original map](https://xiaozilee.github.io/Cityloom/maps/city.json) and open it with **载入地图** (load map).

## Build a street

On an empty site, select **道路 → 林荫大道** (roads → boulevard). Follow the dot from the lower left to the upper right. Release and choose **沿街建楼** (build along the road). Watch the rooftops appear on both sides.

![Browser recording of a boulevard drawn across an empty site. Twelve buildings rise along the street.](docs/brand/avenue.webp)

This browser recording shows a script drawing a **42-unit road** and adding **12 buildings** in one action. Select any building and pull the orange handle up to add floors. Switch it to **环形塔** (round tower) and move the **扭转幅度** (twist) slider.

| A sample district | Walking across the red bridge |
| :---: | :---: |
| [![River channels separate three neighbourhoods](docs/yunjin/town.jpg)](docs/yunjin/town.jpg) | [![A view along the bridge footpath towards the Ferris wheel](docs/yunjin/first-person.jpg)](docs/yunjin/first-person.jpg) |

<details>
<summary><strong>Curves, bridge types, towers and waterfront paths</strong></summary>

![Building palette with thumbnails rendered from the in-game models](docs/palette.jpg)

1. Export the current city if you want to keep it, then select **从空地开始** in the city menu.
2. Choose **道路** (roads). Drag from land to land. The ends snap to nearby roads. Pull the ends to reroute a road or the midpoint to bend it. Cross water to create a bridge. On longer crossings, boulevards and two-way streets support arches, cables and flat decks.
3. Choose **沿街建楼**. The game finds free lots on both sides and skips occupied land. You can edit each building individually or undo the entire row in one step.
4. Select a type under **建筑** (buildings). Tap beside a street to face the entrance towards it or drag out a rectangular footprint. Drag the building to move it, the orange arrow to add floors and the curved arrow to rotate. Pulling one side keeps the opposite side fixed. Sliders resize from the centre. A red preview means releasing will cancel the edit.
5. Adjust the twist of a round tower, the height difference between twin towers or the setbacks of a stepped building. You can also change the window spacing, roof and colours.
6. Explore **绿地** (green spaces), **街景** (street furniture) and **地标** (landmarks). Drag to place rows of trees, benches, lamps or parking spaces. Add a bus stop, court or Ferris wheel. Benches, lamps and coffee kiosks by the water create stretches of promenade.

![A boulevard on a fresh site with individually editable buildings on either side](docs/avenue.jpg)

[Full city data](maps/city.json) · [Six stages of the sample district build, in Chinese](docs/streets.md#云津市的建造记录)

</details>

## Ride through the city

In the [full city](https://xiaozilee.github.io/Cityloom/), select a road with cars and choose **坐进副驾** (passenger seat) or press `J`. The driver follows traffic, waits at lights and takes turns. Drag the view towards the driver to see when they look into the next bend.

[![Night traffic through the windscreen. The car ahead brakes and the dashboard reads zero.](docs/passenger/follow.jpg)](docs/passenger/follow.jpg)

In [Street scenes](https://xiaozilee.github.io/Cityloom/street.html#lights-in), choose **车灯** (headlights), scrub to **4.0 seconds** and pause. Switch between the passenger seat and the street. The car ahead is turning left, your car has just stopped and the brake lights behind you are coming on.

| From the passenger seat | The same moment from the street |
| :---: | :---: |
| [![The car ahead turns left while the speedometer reads zero](docs/passenger/start.jpg)](docs/passenger/start.jpg) | [![Turning cars and a queue of red brake lights](docs/passenger/outside.jpg)](docs/passenger/outside.jpg) |

[Driver close-up](docs/passenger/driver.jpg) · [Portrait view](docs/passenger/mobile-bridge.jpg) · [Street walk](docs/streets.md#从云津市的桥头走进街道) · [Junctions and lighting](docs/streets.md)

## Controls and saves

Click the city name and choose a mode under **画面质量** (graphics quality). The browser remembers this setting. Changing it preserves the camera, map and undo history.

| Mode | When to use it |
| --- | --- |
| **自动** (automatic, default) | For everyday building. The renderer gradually lowers resolution during sustained slowdowns and restores it when performance stabilises. |
| **流畅** (performance) | For drawing roads and moving around large cities. Reduces distant detail and turns off live water reflections. |
| **精细** (detail) | For close views of shop windows, sunsets and photos. Preserves more building detail and sharper reflections. |

Select a street and choose **街头漫步** (walk) or press `G` to follow the pavement. Press `L` to cycle through daylight, dusk and night. Leaving a walk or a ride restores your previous building view.

<details>
<summary>Keyboard shortcuts and touch gestures</summary>

When a tower blocks your view, press `B` or tap the grid on the right. The overhead view uses orthographic projection so roofs align with footprints. Lay roads, select lots or edit buildings, then toggle back to perspective.

| Action | Desktop | Mobile |
| --- | --- | --- |
| Pan | In select mode, drag empty ground. During construction, hold Space and drag | In select mode, drag empty ground with one finger |
| Orbit and tilt | Right-drag, or activate the orbit button and drag | Twist two fingers or slide them vertically. In orbit mode, use one finger |
| Zoom | Scroll or click + and − | Pinch or tap + and − |
| Focus | Double-click or select an object and choose focus | Select an object and tap focus |
| Fine adjustment | Hold Alt to disable snapping | Use the sliders for the selected object |
| Ride on a selected road | `J` to board, Space to pause or resume, Esc to exit | Tap **坐进副驾**, drag to look around and exit at the top right |
| Plan view or overview | `B` or `H` | Grid or frame button on the right |
| Undo or redo | `Ctrl` or `⌘` + `Z`. Add `Shift` to redo | Arrows at the top |
| Lighting, photo or orbit tour | `L`, `P` or `F` | Sun, camera or play button at the top right |

Use keys `1` to `7` to switch tools. Hold Shift when releasing the mouse to keep placing objects. Press `R` to rotate and Delete to remove the selection. The city menu includes an in-game guide.

![The main road crossing a cable-stayed bridge at dusk](docs/cable.jpg)

</details>

<details>
<summary>Save, transfer and photograph your city</summary>

The browser stores your map locally. Choose **导出地图** (export map) to save the name, object settings and IDs as JSON. On another device use **载入地图** (load map). Loading a map replaces the current autosave. The open tab keeps up to 70 undo steps. Export a copy before clearing browser data or moving an offline file. Manual export also works when local storage is disabled.

The camera button saves a PNG without the controls. Desktop photos render at 3840 × 2160 in landscape or 2160 × 3840 in portrait. The camera widens the framing when the window has a different aspect ratio. Touch devices save at the current canvas resolution to limit memory use. The orbit tour circles the current focus, while **沿路穿行** follows the selected road. Both hide the toolbar.

![Rooftop lights, bridge arches and reflections in the water at night](docs/night.jpg)

</details>

## Development

The [Three.js scene](src/view.js) renders the city with WebGL 2. The [vehicle lighting shaders](src/lighting.js) use car positions, headings and occlusion to light the road. The [Vite build](build.mjs) packages JavaScript, styles and map data into standalone HTML files.

Use Node.js 24 or later and npm from the repository root. The build regenerates the main editor, the night view, the street viewer and the legacy editor.

```sh
npm ci
npm run build
npm test
```

Run `npm run dev` for local development. With Playwright’s Chromium installed, run `node test/release.mjs` to check both day and night views, floor edits and switching between saves in desktop and mobile viewports.

In version 0.12 you can lay roads, reshape towers, watch traffic and move the camera freely. The game does not simulate a city economy or route traffic to destinations across the entire city.

The detailed developer notes are in Chinese. [Simulation scope](docs/development.md#模拟范围) · [Mobile rendering](docs/development.md#手机上怎样控制画面开销) · [Test commands](docs/development.md#本地开发) · [Source guide](docs/development.md#源码导览) · [Three.js license](THREE-LICENSE.txt)

---

<p align="center">Prefer building on a hillside? Explore <a href="https://github.com/XiaoziLee/breezebrook/blob/master/README.en.md">Breezebrook · 风起溪湾</a>.</p>
