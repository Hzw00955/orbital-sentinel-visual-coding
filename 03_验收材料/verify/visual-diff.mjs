// 星港残响 · 轨道突围 — 关键帧视觉回归（seed=42 / 标准 / 第 0、600、1800 帧）
// 用法：node verify/visual-diff.mjs          与 golden 比对（差异像素占比 ≤ 1.5%）
//       node verify/visual-diff.mjs --update  重新生成 golden/（1280×720 PNG）
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { HERE, REF } from './lib.mjs';

const UPDATE = process.argv.includes('--update');
const GOLDEN = path.join(HERE, 'golden');
const OUT = path.join(HERE, 'output');
fs.mkdirSync(GOLDEN, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
const FRAMES = [0, 600, 1800];
const THRESHOLD = 0.015;   // 允许差异像素占比 ≤ 1.5%
const TOL = 12;            // 单通道超过 ±12 才计为差异
const results = [];
let failed = 0;
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  if (!cond) { failed++; console.error('  [FAIL] ' + name + ' :: ' + detail); }
  else console.log('  [OK] ' + name + (detail ? ' — ' + detail : ''));
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(pathToFileURL(path.join(REF, 'index.html')).href);
await page.waitForFunction(() => window.__SG_READY__ === true, null, { timeout: 20000 });

async function capture(frame) {
  return page.evaluate(({ frame }) => {
    const SG = window.SG, g = window.__sg.game;
    g.startRun({ seed: 42, difficulty: 'standard' });
    let guard = 0;
    while ((g.phase === 'playing' || g.phase === 'upgrade') && g.tick < frame && guard++ < 60000) {
      if (g.phase === 'upgrade') g.chooseUpgrade(SG.AI.botChooseUpgrade(g.pendingUpgrade.offers));
      else { g.input = SG.AI.botInput(g, g.tick); g.advance(1); }
    }
    // 冻结当前帧：离屏 Canvas 直接按当前状态绘制（不依赖 RAF/时间）
    const c = document.createElement('canvas'); c.width = g.W; c.height = g.H;
    const cx = c.getContext('2d');
    if (g.phase === 'playing') g.phase = 'playing';
    SG.Render.draw(g, cx, { colorblind: false, highContrast: false, reducedFlash: false });
    return { dataUrl: c.toDataURL('image/png'), tick: g.tick, wave: g.waveIndex + 1, score: g.stats.score, phase: g.phase, hash: g.stateHash() };
  }, { frame });
}

for (const frame of FRAMES) {
  const cap = await capture(frame);
  const goldenFile = path.join(GOLDEN, 'kf' + frame + '.png');
  const pngBuf = Buffer.from(cap.dataUrl.split(',')[1], 'base64');
  check('frame ' + frame + ' 状态对齐', cap.tick === frame, 'tick=' + cap.tick + ' wave=' + cap.wave + ' score=' + cap.score + ' hash=' + cap.hash);
  if (UPDATE) {
    fs.writeFileSync(goldenFile, pngBuf);
    check('frame ' + frame + ' golden 生成', pngBuf.length > 50000, goldenFile + ' (' + pngBuf.length + ' bytes)');
    continue;
  }
  if (!fs.existsSync(goldenFile)) { check('frame ' + frame + ' 读取 golden', false, 'missing ' + goldenFile + '（先运行 --update）'); continue; }
  const goldenB64 = fs.readFileSync(goldenFile).toString('base64');
  const diff = await page.evaluate(async ({ curB64, oldB64, tol }) => {
    function load(b64) {
      return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('image load failed')); im.src = 'data:image/png;base64,' + b64; });
    }
    const a = await load(curB64), b = await load(oldB64);
    function px(im) {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const cx = c.getContext('2d'); cx.drawImage(im, 0, 0);
      return cx.getImageData(0, 0, c.width, c.height);
    }
    const da = px(a), db = px(b);
    if (da.width !== db.width || da.height !== db.height) return { sizeMismatch: true, cur: [da.width, da.height], old: [db.width, db.height] };
    let diff = 0; const total = da.width * da.height;
    for (let i = 0; i < da.data.length; i += 4) {
      if (Math.abs(da.data[i] - db.data[i]) > tol || Math.abs(da.data[i + 1] - db.data[i + 1]) > tol || Math.abs(da.data[i + 2] - db.data[i + 2]) > tol) diff++;
    }
    return { width: da.width, height: da.height, diff, total, ratio: diff / total };
  }, { curB64: pngBuf.toString('base64'), oldB64: goldenB64, tol: TOL });
  check('frame ' + frame + ' 尺寸 1280×720', !diff.sizeMismatch && diff.width === 1280 && diff.height === 720, diff.sizeMismatch ? JSON.stringify(diff) : diff.width + 'x' + diff.height);
  check('frame ' + frame + ' 像素差异 ≤1.5%', !diff.sizeMismatch && diff.ratio <= THRESHOLD, JSON.stringify({ diff: diff.diff, total: diff.total, ratioPct: diff.ratio != null ? +(diff.ratio * 100).toFixed(4) : null, thresholdPct: THRESHOLD * 100 }));
  results[results.length - 1].ratio = diff.ratio;
}

const report = { ok: failed === 0 && !UPDATE, mode: UPDATE ? 'update' : 'compare', checkedAt: new Date().toISOString(), thresholdPct: THRESHOLD * 100, tolPerChannel: TOL, frames: FRAMES, results, failed };
if (!UPDATE) fs.writeFileSync(path.join(HERE, 'visual_report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log('visual-diff: ' + (UPDATE ? 'golden updated' : (report.ok ? 'PASS' : 'FAIL')) + ' — ' + results.filter((r) => r.ok).length + '/' + results.length + ' checks');
await browser.close();
process.exitCode = report.ok || UPDATE ? 0 : 1;
