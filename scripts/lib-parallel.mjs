// 多浏览器实例并行逐帧渲染。
// 每个实例只开一个前台标签页：同一浏览器里的后台标签会被暂停合成，截图会卡死。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { launch } from './lib-chrome.mjs';
import { openProject, frame } from './lib-project.mjs';
import { hash } from './lib-cli.mjs';

export const DEFAULT_JOBS = 4;
export const MAX_JOBS = 8;

// 默认 4 路，且不超过可用核数；--jobs 1 等价于原来的串行导出。
export function resolveJobs(requested) {
  const cpus = Math.max(1, os.availableParallelism?.() ?? os.cpus().length);
  if (requested === undefined) return Math.min(DEFAULT_JOBS, cpus);
  return Math.max(1, Math.min(requested, MAX_JOBS, cpus));
}

// 只把需要重画的帧分片，避免续跑时某个实例只分到已复用的空段。
export function planWork(count, reusable, jobs) {
  const todo = [];
  for (let n = 0; n < count; n++) if (!reusable.has(n)) todo.push(n);
  const workers = Math.min(jobs, todo.length);
  const ranges = [];
  for (let i = 0, start = 0; i < workers; i++) {
    const size = Math.floor(todo.length / workers) + (i < todo.length % workers ? 1 : 0);
    ranges.push(todo.slice(start, start + size));
    start += size;
  }
  return { todo, ranges };
}

// 在已就绪的主页面上按分片并行画帧并写盘；每个成功帧回调 onFrame(n, sha256, 字节数)。
// 额外实例按需启动，函数返回前一定关闭；主页面的浏览器由调用方负责关闭。
// reference 给出一个已由主实例验证过的帧（{ n, sha256 }）：额外实例先重画该帧，
// 哈希不一致说明画面依赖实例环境，自动退回单实例串行，保证成片内部一致。
export async function renderFrames({ primary, todo, file, mode, framesDir, frameName, ranges, reference, isStopped = () => false, onReady = () => {}, onFrame }) {
  if (!ranges.length) return { workers: 0 };
  const extra = [];
  let failure;
  try {
    const workers = [{ project: primary }];
    if (ranges.length > 1) {
      const opened = await Promise.allSettled(Array.from({ length: ranges.length - 1 }, async () => {
        const instance = await launch();
        extra.push(instance);
        const page = await openProject(instance, file, mode);
        return { project: { ...page, offsetFrame: primary.offsetFrame } };
      }));
      const failed = opened.find(result => result.status === 'rejected');
      if (failed) throw failed.reason;
      workers.push(...opened.map(result => result.value));
    }
    let active = workers, activeRanges = ranges;
    if (reference && workers.length > 1) {
      const mismatched = [];
      await Promise.all(workers.slice(1).map(async (worker, index) => {
        if (hash(await frame(worker.project, reference.n)) !== reference.sha256) mismatched.push(index + 2);
      }));
      if (mismatched.length) {
        console.warn(`实例 ${mismatched.join('、')} 重画第 ${reference.n} 帧与主实例不一致，改用单实例串行渲染；请检查画面是否依赖未固定的随机数或真实时钟。`);
        active = [workers[0]]; activeRanges = [todo];
        await Promise.allSettled(extra.map(instance => instance.close()));
        extra.length = 0;
      }
    }
    const stopAll = () => Boolean(failure) || isStopped();
    // 实例启动和一致性抽查不计入渲染耗时，避免首帧进度里的剩余时间被启动开销放大。
    onReady();
    await Promise.all(active.map(async (worker, index) => {
      try {
        for (const n of activeRanges[index]) {
          if (stopAll()) return;
          const bytes = await frame(worker.project, n);
          const target = path.join(framesDir, frameName(n));
          fs.writeFileSync(target + '.tmp', bytes);
          fs.renameSync(target + '.tmp', target);
          // 中断或已出错时不再登记，未登记帧会在续跑时按损坏帧重画。
          if (stopAll()) return;
          onFrame(n, hash(bytes), bytes.length);
        }
      } catch (e) {
        failure ||= e;
      }
    }));
    if (failure) throw failure;
    return { workers: active.length };
  } finally {
    await Promise.allSettled(extra.map(instance => instance.close()));
  }
}
