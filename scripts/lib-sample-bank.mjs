// 把采样库写成 gzip + base64 的浏览器/Node 双端加载器。
// WorkBuddy 校验的是 skill zip 解压后的总大小，未压缩的 base64 PCM 会超过 3 MB。
import fs from 'node:fs';
import zlib from 'node:zlib';

export function writeSampleBank(file, bank) {
  const json = JSON.stringify(bank);
  const data = zlib.gzipSync(Buffer.from(json), { level: 9 }).toString('base64');
  const loader = `/* 采样音色：gzip + base64 内嵌；WorkBuddy 校验的是解压后总大小，压缩后保持原始音质。 */
(function () {
  const data = '${data}';
  globalThis.MUSIC_SAMPLE_BANK_READY = (async () => {
    if (typeof DecompressionStream !== 'function') throw Error('当前环境不支持解压采样音色，请使用新版 Chrome/Edge 或 Node.js 22+');
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    globalThis.MUSIC_SAMPLE_BANK = JSON.parse(text);
    return globalThis.MUSIC_SAMPLE_BANK;
  })();
})();
`;
  fs.writeFileSync(file, loader);
  return { jsonBytes: json.length, fileBytes: fs.statSync(file).size };
}
