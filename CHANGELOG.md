# 更新说明

## 1.8.0

- 配乐从程序化采样引擎改为 **5 首 FreePD CC0 商务成品曲**：Arpent（科技）、Chronos（数据/信息系统）、Favorite（产品）、Motions（品牌）、Inventing Flight（科普）；每首附 60 秒循环源。
- 删除 2.54MB 的 `sample-bank.js`、采样音色分支和旧版程序化配乐工作台；工作台改为试听、选曲和生成长音轨命令。
- 新增 `node scripts/music.mjs list` 与 `build`：把 60 秒源按 2 秒等功率交叉淡化接成任意目标时长，默认 5 首轮换，也可单曲循环；5 分钟、10 分钟视频可直接生成精确长度的 M4A/WAV，并写 `.bgm.json` 与 `.credits.txt`。
- 每首源先做响度匹配，长音轨约 −18 LUFS；曲目授权、作者、来源与原曲哈希见 `workbench/LICENSES.md`。
- 发布包从约 2.65MiB 降到约 1.93MB（zip 1.79MB），仍低于 WorkBuddy 3MB 限制。
- 预览阶段新增 `check.mjs --quick`：几秒内验证 `file://` 资源、播放/暂停/拖动/重播并留首帧，不再在用户首次查看前跑全量确定性/关键帧总览；全量检查留给导出前的高风险项目。

**升级提示**：旧的 `music.mjs init/render` 和 `score.json` 流程已移除；已有项目里的 `assets/score.wav` 不受影响。新项目请从 `workbench/index.html` 选曲，用 `music.mjs build` 生成长音轨后接入 `audio.src`。60 秒源不要直接硬循环；5/10 分钟长片请用 `--duration 300/600` 生成。

## 1.7.2

- 修复内嵌视频预览时等待定位导致的闪烁。新版模板会保留上一完整画面，目标帧准备好后同步更新画面、字幕、时间码和进度条。
- 修复连续拖动时旧请求覆盖新画面的问题。播放器串行处理定位，跳过排队中的过期请求，过期帧完成后也不会提交。
- WorkBuddy 技能包随附内嵌 MP4 的双缓冲示例。示例在定位超时或解码失败时报告错误并保留上一帧。浏览器回归测试覆盖 600 毫秒延迟、连续拖动、拖回原进度和超时后重新定位。

使用旧版模板生成的项目，可以替换 `runtime.js` 并同步更新 `index.html`、`player.css` 中的进度控件。如果项目在等待视频定位时已开始修改可见画布，请按[内嵌视频示例](references/embedded-video.js)改为离屏合成，并由 `render` 返回同步提交函数。
