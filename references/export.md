# 导出预估与中断续跑

仅在用户看过当前 HTML 并确认导出后使用。先在网页中审片。

## 片段与章节导出

用户只要某一段时，选下面一种方式。默认仍导出整片。

```bash
node scripts/export.mjs path/to/my-video --chapter 2 --out output/part-2
node scripts/export.mjs path/to/my-video --chapter "提交审批" --out output/submit
node scripts/export.mjs path/to/my-video --from 8.2 --to 15 --out output/clip
```

`--chapter` 接受从 1 开始的序号或唯一的完整章节标题，纯数字按序号解释。与 `--from`、`--to` 互斥。区间单位为原片秒数，包含起点，不含终点，省略一端时使用片头或片尾。边界向上取到最近的帧。`--smoke` 只取所选段的前两秒，`--estimate` 也按所选段计算。续跑要保留原来的范围参数。

不必先生成整片 MP4。仅绘制选定范围的帧，画面继续使用原片绝对时间，源音轨从相同位置截取，章节、字幕和文件帧号从零开始。程序化音轨仍会先合成完整音频。`render.json` 的 `clip.startFrame`、`endFrame`、`start`、`end` 记录实际来源区间，`partial` 表示指定过范围。片段验收只对该区间有效。

## 耗时与空间预估

```bash
node scripts/export.mjs path/to/my-video --format landscape --estimate --out output/my-film
```

抽取全片不同位置的帧，估算逐帧渲染时间和帧文件空间，显示目标磁盘可用空间。预估只在内存中截图，不创建输出目录、帧序列或 MP4。`--smoke --estimate` 只估算两秒，省略 `--smoke` 才是全片。

时间是抽样估算，只涵盖逐帧渲染；音轨处理、编码、验收和复杂镜头带来的变化另计。正式导出也会自动预估，在逐帧过程中更新剩余渲染时间；不要承诺为准确的总耗时。空间按抽样帧大小和余量估算，导出前检查可用空间。`renderSeconds` 是单实例耗时，`parallelSeconds` 是按并行路数折算后的估算。

## 并行渲染

正式导出默认 4 路并行：每个实例一个独立浏览器和一个前台标签页，按帧号分片各自渲染、截图、落盘，主进程合并哈希并写检查点。实测 4 路约为单路吞吐的 2.4–3.2 倍（1080p DOM 项目约 3.2 倍，three.js 项目约 2.4 倍）。

- 必须一实例一标签页：同一浏览器里的后台标签会被暂停合成，截图会卡住不返回。
- `--jobs` 默认 4，可选 1–8；`--jobs 1` 等于原来的串行导出。并行越多，内存占用越高（每实例一个 1080p 页面）。
- 帧内容与串行一致：确定性检查仍在主实例上串行完成，帧号、哈希与验收口径不变。额外实例启动后会先重画一个已校验的采样帧并比对哈希；不一致说明画面依赖实例环境，导出会打印警告并自动退回单实例串行。
- `--jobs` 不进入续跑指纹：换并行路数不必换输出目录。
- 中断时未登记哈希的帧按损坏帧处理，续跑会重画。

## 续跑

首次导出使用新目录。若中断，保留全部文件，使用原项目、原参数和原输出目录，加 `--resume`：

```bash
node scripts/export.mjs path/to/my-video --format landscape --out output/my-film --resume
```

两秒试导出续跑时仍需传 `--smoke`，无声版仍需 `--silent`。`--crf`、`--preset` 等参数须与首次一致。

续跑核对全部项目文件的哈希、入口、画幅、帧率、片长、声音选项、浏览器版本与路径、Node、FFmpeg 版本和导出脚本指纹，并比对采样画面。输出目录及 `.git/.cache/node_modules/.test-output` 不计入源文件；项目内符号链接应先替换为实际文件。字体和素材尽量随项目提供。

- 同版本且哈希、尺寸正确的 PNG 帧直接复用；缺失、损坏或未写入检查点的帧重新渲染。
- 每 30 帧及异常退出时保存检查点。进程被强制终止时，最后一组未记录的帧可能需要重画。
- 源码、素材、参数或环境变化时拒绝复用，原报告保留。先重新检查和预览，再使用新输出目录。
- 编码和验收阶段中断时，可复用完整帧重新编码；不支持从半个 MP4 的字节位置继续。编码使用独立临时文件，已有影片会保留为 `video-previous-*.mp4`。
- 已完成的同版本成片只重新验收，不重复渲染或编码。导出锁阻止同一目录被多个进程同时写入；同机已结束进程的旧锁可自动回收。
- 旧版无完整指纹的导出目录不支持续跑，使用新目录。保留 `frames/` 才能恢复帧；最终交付后可按需清理。

`render.json` 的 `status` 可为 `preparing/rendering/encoding/verifying/interrupted/failed/complete`。`reusedFrames` 是本次复用帧数，`frameHashes` 是已记录帧校验值，`estimate` 保存当前估算。最终仍须 `status: complete`、`smoke: false` 和 `verify-report.json.ok: true`。
