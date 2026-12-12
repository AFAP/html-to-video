# DeepSeek · 深度求索

[在线播放](https://afap.github.io/html-to-video/) · [查看 HTML 源码](https://github.com/AFAP/html-to-video/blob/main/examples/deepseek-whale/index.html)

一条用程序生成的非官方概念短片。双击 `index.html` 观看，点击播放启动音乐。← / → 可逐帧审片，底部的倍速与静音仅用于预览。画幅 1920 × 1080，30 fps，共 600 帧。

| 时间 | 画面与内容 |
| --- | --- |
| 0–4 秒 | 光束穿透水面，巨鲸游入深海。介绍 DeepSeek 的推理与编程能力。 |
| 4–8 秒 | 镜头切到鲸尾，把动画问题拆成振幅、频率和相位。 |
| 8–12 秒 | 逐字写出正弦函数，光带由头部扫至尾鳍。 |
| 12–16 秒 | 从编程转到写作，用两句短诗描绘鲸和星海。 |
| 16–20 秒 | 镜头拉远，鲸鱼与片名同框，音乐淡出。 |

名称与产品入口见 [DeepSeek 官网](https://www.deepseek.com/)。推理与编程的背景资料来自官方项目 [DeepSeek-R1](https://github.com/deepseek-ai/DeepSeek-R1) 和 [DeepSeek-Coder](https://github.com/deepseek-ai/DeepSeek-Coder)。鲸鱼问题、示意函数和短诗为本片创作，不代表产品实测或官方宣传语。

[whale.js](whale.js) 构造参数化鲸身、胸鳍和尾鳍，按绝对时间形变并投影。[project.js](project.js) 控制水面折射、海流、镜头与排字。[tide.js](tide.js) 在浏览器内合成 120 BPM 的原创立体声配乐，使用振荡器、噪声、包络和延迟。没有引用外部图像、视频、音乐采样或在线服务。
