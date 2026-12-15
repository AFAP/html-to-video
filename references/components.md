# 可组合的画面组件

演示软件操作或展示完整系统截图时，优先用[系统演示模板](system-demo.md)保持原图比例。其 `rect` 相对原图，运镜会同时移动高亮和鼠标。以下通用组件的 `rect` 则相对整幅画面，`scene.image` 默认居中裁切。

新项目已在 `project.js` 前加载 `components.js`，提供全局 `VideoComponents`。已有项目先复制该文件并以普通 script 加载；不需要构建工具。可以与已有 DOM、SVG、Canvas 混用。

标准标题、数字、对比、流程、图片和下三分之一条优先调用本页对应 `scene.*` 方法。任务明确指定这些组件时直接调用，按选定画幅给每块传入 0–1 比例的 `rect`。自定义 DOM、SVG 或 Canvas 用于现成组件无法表达的图层。任务要求每个画面块统一按比例定位时，自定义层也使用百分比或按 `ctx.width` / `ctx.height` 把 0–1 比例换算成像素。

```js
let scene;
window.VIDEO_PROJECT = {
  title: '产品介绍', fps: 30, duration: 12,
  setup(ctx) {
    ctx.stage.style.background = '#101c38';
    scene = VideoComponents.create(ctx.stage, ctx);
    scene.title({ text: '从想法到成品', subtitle: '一个共用的时间轴', start: 0, end: 4,
      fontSize: 80, rect: { x: 0.08, y: 0.2, width: 0.84, height: 0.3 } });
    scene.counter({ from: 0, to: 98.6, decimals: 1, suffix: '%', label: '完成率（示例）', start: 4, end: 8,
      rect: { x: 0.08, y: 0.24, width: 0.84, height: 0.4 } });
    scene.flow({ steps: ['内容', 'HTML', '视频'], start: 8, end: 12,
      rect: { x: 0.08, y: 0.3, width: 0.84, height: 0.28 } });
  },
  render(t) { scene.render(t); }
};
```

所有组件用绝对时间计算，支持乱序定位。`start` 包含、`end` 不包含；`enter`/`exit` 是入退场秒数，默认 0.6/0.3。共同参数：

| 参数 | 含义 |
| --- | --- |
| `rect` | `x/y/width/height` 为画幅比例；按所选画幅排版 |
| `fontSize`, `color` | 字号（原始像素）与文字颜色 |
| `animation` | `slide`（默认）、`fade`、`zoom` 或 `none` |
| `enter`, `exit` | 动画时长；设 0 可立即出现或消失 |
| `camera`, `depth` | 按绝对时间运镜，景深系数控制每层位移、缩放与旋转幅度 |

组件接口：

| 方法 | 特有参数 |
| --- | --- |
| `scene.title()` | `text`, `subtitle` |
| `scene.counter()` | `from`, `to`, `decimals`, `prefix`, `suffix`, `label`, `animateDuration` |
| `scene.comparison()` | `items: [{label, value, color?}]`, `max`, `suffix`, `accent`, `animateDuration`；值须非负 |
| `scene.flow()` | `steps: ['步骤一', '步骤二']`, `direction: 'horizontal'/'vertical'`；默认竖屏纵向 |
| `scene.image()` | 本地 `src`, `zoomFrom`, `zoomTo`；必须指定有限 `end`，默认居中裁切 |
| `scene.lowerThird()` | `text`, `subtitle`, `background`, `accent`；用 rect 放到合适位置 |
| `scene.typewriter()` | `text` 逐字显现，`highlight` 高亮第一个匹配短语，`animateDuration` 控制书写秒数 |
| `scene.chart()` | `kind` 为 `bar`、`line`、`pie`，共用 `items: [{label,value,color?}]`、`suffix`、`animateDuration`。数值非负，饼图总和大于零 |
| `scene.timeline()` | `items: [{ at, label, text? }]` 按绝对秒递增，`direction` 同 flow |
| `scene.transition()` | 在图层最后添加，全幅覆盖。可用 `kind: 'wipe'`、`'iris'` 或 `'fade'`，`fill` 指定遮罩颜色。区间中点完全覆盖，适合作为换镜时刻 |

## 统一风格与运镜

在 `VIDEO_PROJECT` 指定 `theme`，再用 `VideoComponents.create(ctx.stage, ctx)` 创建图层。预设有 `classic`、`ocean`、`cinema`、`paper`，也可传自定义对象，支持 `background`、`color`、`accent`、`panel`、`fontFamily`、`enter`。各层可单独覆盖。

```js
const camera = { start: 0, end: 4, from: { zoom: 1.04 }, to: { zoom: 1.17, x: -0.04 } };
scene.image({ src: 'assets/coast.jpg', start: 0, end: 4, camera, depth: 0.6,
  zoomTo: 1, rect: { x: 0, y: 0, width: 1, height: 1 } });
scene.typewriter({ start: 0.3, end: 4, text: '一起探索深海', highlight: '深海',
  camera, depth: 1, rect: { x: .08, y: .35, width: .84, height: .2 } });
scene.transition({ start: 3.7, end: 4.3, kind: 'iris', fill: '#051631' });
```

`x/y` 为相对画幅的平移量，`zoom` 为缩放倍数，`rotate` 单位为度，`blur` 为模糊像素。前后景用不同 `depth` 形成视差。自绘时用 `VideoComponents.cameraAt(t, camera, depth)` 得到同样的插值。在起止画面确认边缘没有意外露底。

在 `render(t, ctx)` 中按 `ctx.beatAt(t)` 读取当前拍，返回 `index`、`bpm`、`time`（本拍起点）、`phase`（0–1）和 `pulse`（从 1 衰减至 0）。没有参考节拍时返回 `null`。可从 `VIDEO_PROJECT.beatGrid = { bpm: 120, beatOffset: 0 }` 或[浏览器配乐方案](music.md#按章选曲与踩点)获取参考拍点。

在项目 `async setup(ctx)` 末尾执行 `await scene.ready()`，等待图片解码和组件字体就绪。所有画面更新都在 `render(t)` 内调用 `scene.render(t)`，不要给组件再加 CSS 自动动画。组件返回 DOM 节点，可继续定制外观；更改影响动画的样式时仍须保持绝对时间驱动。

组件保留稳定合成层，减少透明度和位移动画造成的文字抗锯齿切换。组件提供基础构图，不自动避免重叠；字幕、标题、图形与留白仍应按内容安排，并检查当前画幅。
