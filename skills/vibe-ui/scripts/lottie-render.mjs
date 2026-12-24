#!/usr/bin/env node
// Draws frames of a Lottie file into one PNG, with an installed Chrome, Edge, Chromium or Brave.
//
//   node lottie-render.mjs anim.json --frames 0,30,60,90 [--size 240] [--cols 4] [--bg #ffffff] [--out sheet.png]
//   node lottie-render.mjs anim.json --segments            # one frame at the start, middle and end of every marker
//   node lottie-render.mjs anim.json --frames 0..120:20    # range with step
//
// CHROME_PATH chooses the browser. --no-sandbox is only for containers, and only for files you trust: a Lottie file can hold code.
// The lottie-web player comes from LOTTIE_PLAYER (a file path) or ./node_modules/lottie-web, else it is downloaded from jsDelivr.
// Exit code: 0 drawn, 2 it could not be drawn.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, sleep } from './lib/browser.mjs';
import { decode } from './lib/png.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && /\.json$/i.test(a));
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : dflt;
};
if (!file) {
  console.error(
    'Usage: node lottie-render.mjs <anim.json> --frames 0,30,60 | --segments [--size 240] [--cols 4] [--bg #fff] [--out sheet.png]',
  );
  process.exit(2);
}

const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const size = +opt('size', 240);
let frames = [];
const fr = opt('frames', null);
if (fr) {
  for (const part of fr.split(',')) {
    const m = part.match(/^(\d+)\.\.(\d+)(?::(\d+))?$/);
    if (m) for (let f = +m[1]; f <= +m[2]; f += +(m[3] || 10)) frames.push(f);
    else frames.push(+part);
  }
} else if (args.includes('--segments') && data.markers?.length) {
  for (const m of data.markers) {
    const a = m.tm,
      b = m.tm + (m.dr || 0);
    frames.push(a, Math.round((a + b) / 2), Math.max(a, b - 1));
  }
} else {
  const n = 6;
  for (let i = 0; i < n; i++) frames.push(Math.round(data.ip + ((data.op - 1 - data.ip) * i) / (n - 1)));
}
frames = [...new Set(frames)];
const cols = +opt('cols', Math.min(frames.length, 6));
const bg = opt('bg', '#ffffff');
const out = path.resolve(opt('out', file.replace(/\.json$/i, '.sheet.png')));
const label = (f) => {
  const m = (data.markers || []).find((k) => f >= k.tm && f < k.tm + (k.dr || 0));
  return m ? `${m.cm} · f${f}` : `f${f}`;
};

async function player() {
  const local = [process.env.LOTTIE_PLAYER, path.resolve('node_modules/lottie-web/build/player/lottie_svg.min.js')].find(
    (p) => p && fs.existsSync(p),
  );
  if (local) return fs.readFileSync(local, 'utf8');
  const res = await fetch('https://cdn.jsdelivr.net/npm/lottie-web@5.13.0/build/player/lottie_svg.min.js');
  if (!res.ok) throw new Error('Could not load lottie-web; set LOTTIE_PLAYER to a local lottie_svg.min.js');
  return res.text();
}

const ratio = data.h / data.w;
const cellW = size,
  cellH = Math.round(size * ratio),
  labelH = 18;
const rows = Math.ceil(frames.length / cols);
const W = cols * cellW,
  H = rows * (cellH + labelH);
const inScript = (value) => JSON.stringify(value).replace(/</g, '\\u003c'); // "</script>" in the file must not end the script
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:${bg}}#g{display:grid;grid-template-columns:repeat(${cols},${cellW}px)}
.c{width:${cellW}px}.l{height:${labelH}px;font:11px/18px monospace;color:#555;padding-left:4px;background:#fff;overflow:hidden;white-space:nowrap}.a{width:${cellW}px;height:${cellH}px}
</style><script>${await player()}</script></head><body><div id="g"></div><script>
const data=${inScript(data)};const frames=${inScript(frames)};const labels=${inScript(frames.map(label))};
let left=frames.length;
frames.forEach((f,i)=>{const c=document.createElement('div');c.className='c';c.innerHTML='<div class="l"></div><div class="a"></div>';c.firstChild.textContent=labels[i];
document.getElementById('g').appendChild(c);const a=lottie.loadAnimation({container:c.querySelector('.a'),renderer:'svg',loop:false,autoplay:false,
animationData:JSON.parse(JSON.stringify(data)),rendererSettings:{preserveAspectRatio:'xMidYMid meet'}});a.addEventListener('DOMLoaded',()=>{a.goToAndStop(f,true);if(!--left)document.body.dataset.drawn='yes';});});
</script></body></html>`;
const tmp = path.join(os.tmpdir(), `lottie-render-${process.pid}.html`);
let shot, browser;
try {
  fs.writeFileSync(tmp, html);
  browser = await launch({ noSandbox: args.includes('--no-sandbox') });
  const page = await browser.newPage("globalThis.__vibe = { drawn: () => document.body.dataset.drawn === 'yes' }");
  await page.viewport(W, H);
  await page.goto(pathToFileURL(tmp).href);
  for (let i = 0; i < 100 && !(await page.call('drawn')); i++) await sleep(50);
  await page.frames();
  shot = await page.shot({ x: 0, y: 0, width: W, height: H, beyond: true });
} catch (error) {
  console.error('No picture was made:', error.message.replace('pass --browser <path>', 'set CHROME_PATH'));
} finally {
  await browser?.close();
  fs.rmSync(tmp, { force: true });
}
if (!shot) process.exit(2);
// A player that fails still leaves a picture: a sheet of empty boxes.
function drawn({ data: pixels, width }) {
  return frames.some((_, i) => {
    const left = (i % cols) * cellW,
      top = Math.floor(i / cols) * (cellH + labelH) + labelH,
      first = pixels.readUInt32BE((top * width + left) * 4);
    for (let y = top; y < top + cellH; y += 1)
      for (let x = left; x < left + cellW; x += 1) if (pixels.readUInt32BE((y * width + x) * 4) !== first) return true;
    return false;
  });
}
const picture = decode(shot);
if (picture.width < W || picture.height < H || !drawn(picture)) {
  console.error('Every frame is one flat color: the player drew nothing, or these frames are empty. Ask for other frames.');
  process.exit(2);
}
fs.writeFileSync(out, shot);
console.log(JSON.stringify({ out, frames, size: [W, H], browser: browser.product }, null, 1));
