// 星港残响 · 轨道突围 — 性能与 10 分钟长局验证（Node + headless Chromium）
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadSG, makeReporter, HERE, REF } from './lib.mjs';
const SG = loadSG();
const cfg = SG.CONFIG;
const rep = makeReporter('perf');

/* ---------- 1) Node：10 分钟长局（≥36000 帧）与单帧耗时 ---------- */
function playGame(seed, difficulty, maxFrames) {
  const g = new SG.Game(cfg);
  g.startRun({ seed, difficulty });
  const times = [];
  let frames = 0;
  const max = { playerBullets: 0, enemyBullets: 0, particles: 0, drops: 0, enemies: 0 };
  const t0 = performance.now();
  while (frames < maxFrames && (g.phase === 'playing' || g.phase === 'upgrade')) {
    if (g.phase === 'upgrade') {
      g.chooseUpgrade(SG.AI.botChooseUpgrade(g.pendingUpgrade.offers));
      continue;
    }
    g.input = SG.AI.botInput(g, g.tick);
    const a = performance.now();
    g.advance(1);
    const dt = performance.now() - a;
    if (times.length < 200) times.push(dt); else if (dt > 1) times.push(dt);
    frames++;
    max.playerBullets = Math.max(max.playerBullets, g.playerBullets.length);
    max.enemyBullets = Math.max(max.enemyBullets, g.enemyBullets.length);
    max.particles = Math.max(max.particles, g.particles.length);
    max.drops = Math.max(max.drops, g.drops.length);
    max.enemies = Math.max(max.enemies, g.enemies.length);
  }
  return { frames, ms: performance.now() - t0, times, max, result: g.result, phase: g.phase };
}
let totalFrames = 0, totalMs = 0, runs = 0, allTimes = [], maxAll = { playerBullets: 0, enemyBullets: 0, particles: 0, drops: 0, enemies: 0 }, seed = 42;
const results = [];
let soakFrames = 0;
const SOAK_GOAL = 36000; // 10 分钟 × 60Hz
while (soakFrames < SOAK_GOAL) {
  const r = playGame(seed + runs, runs % 2 === 0 ? 'standard' : 'veteran', 60000);
  runs++;
  soakFrames += r.frames;
  totalFrames += r.frames; totalMs += r.ms;
  allTimes = allTimes.concat(r.times);
  for (const k of Object.keys(maxAll)) maxAll[k] = Math.max(maxAll[k], r.max[k]);
  results.push({ seed: seed + runs - 1, frames: r.frames, ms: +r.ms.toFixed(1), victory: !!(r.result && r.result.victory), score: r.result ? r.result.score : null, max: r.max });
}
allTimes.sort((a, b) => a - b);
const pct = (p) => allTimes[Math.min(allTimes.length - 1, Math.floor(allTimes.length * p))];
const avgMs = totalMs / totalFrames;
rep.check(totalFrames >= SOAK_GOAL, '长局累计 ≥ 36000 帧（10 分钟 @60Hz）', { totalFrames });
rep.check(avgMs <= 8, '平均单帧 ≤ 8 ms', { avgMs: +avgMs.toFixed(3) });
rep.check(pct(0.99) <= 25, 'P99 单帧 ≤ 25 ms', { p99: +pct(0.99).toFixed(2) });
for (const [k, lim] of Object.entries({ playerBullets: cfg.limits.playerBullets, enemyBullets: cfg.limits.enemyBullets, particles: cfg.limits.particles, drops: cfg.limits.drops })) {
  rep.check(maxAll[k] <= lim, `对象池上限 ${k} ≤ ${lim}`, { max: maxAll[k] });
}
rep.check(maxAll.enemies <= 40, '同屏敌机数受控 ≤ 40', { max: maxAll.enemies });
rep.check(results.every((r) => r.victory), '长局中每局 bot 均通关（无卡死）');
rep.check(results.every((r) => r.ms < 4000), '每局逻辑耗时 < 4 s（不随局数累积变慢）');

/* ---------- 2) headless Chromium：浏览器内帧耗时 ---------- */
let browserRes = null;
try {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const url = pathToFileURL(path.join(REF, 'index.html')).href;
  await page.goto(url);
  await page.waitForFunction(() => window.__SG_READY__ === true, null, { timeout: 20000 });
  browserRes = await page.evaluate(() => {
    const g = window.__game;
    g.startRun({ seed: 10175, difficulty: 'veteran' });
    let n = 0, maxBullets = 0;
    const times = [];
    while (n < 3600 && (g.phase === 'playing' || g.phase === 'upgrade')) {
      if (g.phase === 'upgrade') { g.chooseUpgrade(window.SG.AI.botChooseUpgrade(g.pendingUpgrade.offers)); continue; }
      g.input = window.SG.AI.botInput(g, g.tick);
      const a = performance.now();
      g.advance(1);
      times.push(performance.now() - a);
      n++;
      maxBullets = Math.max(maxBullets, g.enemyBullets.length);
    }
    times.sort((a, b) => a - b);
    const sum = times.reduce((a, b) => a + b, 0);
    return { frames: n, avgMs: sum / times.length, p99: times[Math.floor(times.length * 0.99)], maxMs: times[times.length - 1], maxEnemyBullets: maxBullets, phase: g.phase };
  });
  await browser.close();
  rep.check(browserRes.frames === 3600, '浏览器内推进 3600 帧', { frames: browserRes.frames });
  rep.check(browserRes.avgMs <= 8, '浏览器内平均帧时 ≤ 8 ms', { avgMs: +browserRes.avgMs.toFixed(3) });
  rep.check(browserRes.maxEnemyBullets <= cfg.limits.enemyBullets, '浏览器内敌弹池 ≤ 上限', { max: browserRes.maxEnemyBullets });
} catch (e) {
  rep.check(false, 'Playwright 浏览器性能测量失败：' + e.message);
}

const report = {
  ok: rep.state.failed === 0,
  checkedAt: new Date().toISOString(),
  node: {
    soakFrames, goal: SOAK_GOAL, runs, totalMs: +totalMs.toFixed(1), avgMsPerFrame: +avgMs.toFixed(4),
    p50: +pct(0.5).toFixed(4), p99: +pct(0.99).toFixed(4), maxObj: maxAll,
    perRun: results.map((r) => ({ frames: r.frames, ms: r.ms, victory: r.victory, score: r.score }))
  },
  browser: browserRes,
  passed: rep.state.passed, failed: rep.state.failed
};
fs.writeFileSync(path.join(HERE, 'performance.json'), JSON.stringify(report, null, 2), 'utf8');
rep.done();
