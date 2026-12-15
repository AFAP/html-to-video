// 只在本机合成。文稿通过标准输入传递，不拼接到命令行或脚本。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { hash } from './lib-cli.mjs';

const hz = 24000;
export function decodeSpeech(bytes) {
  const tag = i => bytes.toString('ascii', i, i + 4);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw Error('请提供 16 位 PCM WAV 旁白');
  let channels, rate, pcm;
  for (let i = 12; i + 8 <= bytes.length;) {
    const size = bytes.readUInt32LE(i + 4), p = i + 8;
    if (p + size > bytes.length) throw Error('WAV 数据不完整');
    if (tag(i) === 'fmt ') {
      if (size < 16 || bytes.readUInt16LE(p) !== 1 || bytes.readUInt16LE(p + 14) !== 16) throw Error('旁白需要 16 位 PCM WAV');
      channels = bytes.readUInt16LE(p + 2);
      rate = bytes.readUInt32LE(p + 4);
    }
    if (tag(i) === 'data') pcm = bytes.subarray(p, p + size);
    i = p + size + (size & 1);
  }
  if (![1, 2].includes(channels) || !rate || !pcm?.length || pcm.length % (channels * 2)) throw Error('无效的单声道或双声道 WAV');
  const samples = pcm.length / (channels * 2);
  return { duration: samples / rate, pcm, samples, rate, channels };
}

// 输出单声道母带。每一步从绝对帧号定位，静音间隔不累积舍入误差。
export function joinSpeech(steps, clips, duration) {
  const bytes = Buffer.alloc(44 + Math.round(duration * hz) * 2);
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(hz, 24); bytes.writeUInt32LE(hz * 2, 28);
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36); bytes.writeUInt32LE(bytes.length - 44, 40);
  for (const [i, clip] of clips.entries()) {
    if (!clip) continue;
    const { pcm, samples, channels, rate } = clip;
    const offset = Math.round(steps[i].speechStart * hz);
    const read = n => channels === 1 ? pcm.readInt16LE(n * 2) : (pcm.readInt16LE(n * 4) + pcm.readInt16LE(n * 4 + 2)) / 2;
    for (let j = 0; j < Math.round(clip.duration * hz); j++) {
      const at = j * rate / hz, a = Math.floor(at), f = at - a;
      const value = read(a) * (1 - f) + read(Math.min(samples - 1, a + 1)) * f;
      bytes.writeInt16LE(Math.round(value), 44 + 2 * (offset + j));
    }
  }
  return bytes;
}

const windowsScript = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$job = [Console]::In.ReadToEnd() | ConvertFrom-Json
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $selected = $s.GetInstalledVoices() | Where-Object {
    $_.Enabled -and (($_.VoiceInfo.Name -eq $job.voice) -or (!$job.voice -and $_.VoiceInfo.Culture.Name -eq $job.lang))
  } | Select-Object -First 1
  if (!$selected) { throw "No installed voice for $($job.lang) $($job.voice)" }
  $s.SelectVoice($selected.VoiceInfo.Name)
  $s.Rate = $job.rate
  foreach ($item in $job.items) {
    $s.SetOutputToWaveFile($item.file)
    $s.Speak([string]$item.text)
    $s.SetOutputToNull()
  }
} finally { $s.Dispose() }`;

function run(file, args, input, count = 1) {
  const result = spawnSync(file, args, { input, windowsHide: true, encoding: 'utf8',
    timeout: Math.min(300000, 20000 + count * 5000) });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stderr.trim().slice(0, 260) || '本地配音失败');
}

function systemSpeech(items, { voice, lang, rate }) {
  if (process.platform === 'win32') {
    run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', windowsScript],
      JSON.stringify({ voice, lang, rate, items }), items.length);
  } else if (process.platform === 'darwin') {
    if (!voice) throw Error('macOS 请用 --voice 指定已安装的本机音色');
    for (const item of items) run('/usr/bin/say', ['-v', voice, '-r', String(175 + rate * 10),
      '--file-format=WAVE', '--data-format=LEI16@24000', '-o', item.file], item.text);
  } else if (process.platform === 'linux') {
    for (const item of items) run('espeak-ng', ['--stdin', '-v', voice || (lang === 'zh-CN' ? 'cmn' : lang),
      '-s', String(175 + rate * 10), '-w', item.file], item.text);
  } else throw Error('当前平台未配置本地语音合成');
}

// 缓存独立于成片文件夹，只存已成功解码的句子。相同文案只生成一次。
export function synthesizeLines(lines, settings, cache, engine = systemSpeech) {
  const keys = lines.map(text => text ? hash(JSON.stringify([1, process.platform, settings, text])) : null);
  const pending = new Map(), results = new Map();
  for (const [i, key] of keys.entries()) {
    if (!key || results.has(key) || pending.has(key)) continue;
    try {
      results.set(key, decodeSpeech(fs.readFileSync(path.join(cache, key + '.wav'))));
    } catch { pending.set(key, lines[i]); }
  }
  const reused = results.size;
  let error;
  if (pending.size) {
    let tmp;
    try {
      tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'video-narration-'));
      const items = Array.from(pending, ([key, text]) => ({ key, text, file: path.join(tmp, key + '.wav') }));
      engine(items, settings);
      for (const { key, file } of items) {
        const bytes = fs.readFileSync(file);
        results.set(key, decodeSpeech(bytes));
        try {
          fs.mkdirSync(cache, { recursive: true });
          const dest = path.join(cache, key + '.wav');
          const temp = dest + '.' + process.pid + '.tmp';
          fs.writeFileSync(temp, bytes, { flag: 'wx' });
          fs.renameSync(temp, dest);
        } catch { /* 缓存不可写时仍能交付已生成的音频 */ }
      }
    } catch (e) {
      // 缓存中的句子仍可用于预览。由调用方决定是否必须有完整配音。
      error = e;
    } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  return { clips: keys.map(key => results.get(key)), reused, generated: results.size - reused, error };
}
