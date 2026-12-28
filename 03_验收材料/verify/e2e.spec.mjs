// 星港残响 · 轨道突围 — 端到端验收（Playwright + Chromium，13 项）
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { HERE, REF, PKG } from './lib.mjs';

const shots = path.join(HERE, 'screenshots');
fs.mkdirSync(shots, { recursive: true });
const out = path.join(HERE, 'output');
fs.mkdirSync(out, { recursive: true });
const url = pathToFileURL(path.join(REF, 'index.html')).href;
const results = [];
let consoleErrors = [];
let pageErrors = [];
let browser, ctx, page;

async function test(id, name, fn) {
  try {
    await fn();
    results.push({ id, name, ok: true });
    console.log('  [OK] ' + id + ' ' + name);
  } catch (e) {
    results.push({ id, name, ok: false, error: String(e && e.message || e) });
    console.error('  [FAIL] ' + id + ' ' + name + ' :: ' + (e && e.message || e));
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function eq(a, b, msg) { if (a !== b) throw new Error(msg + ' (actual=' + JSON.stringify(a) + ', expected=' + JSON.stringify(b) + ')'); }
async function state() { return page.evaluate(() => window.__game.snapshot()); }

async function main() {
  browser = await chromium.launch();
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await test('T1', '页面加载就绪、零运行时外部资源、无报错', async () => {
    await page.goto(url);
    await page.waitForFunction(() => window.__SG_READY__ === true, null, { timeout: 20000 });
    const meta = await page.evaluate(() => window.__sg.cfg.meta);
    eq(meta.task, '10175', 'task');
    eq(meta.scene, '太空射击', 'scene');
    eq(meta.type, '网页游戏', 'type');
    eq(meta.difficulty, '专家', 'difficulty');
    const titles = await page.title();
    assert(titles.includes('星港残响'), '页面标题包含 星港残响');
    const reqs = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /^https?:/.test(n)));
    eq(reqs.length, 0, '无 http(s) 外部资源请求');
    await page.screenshot({ path: path.join(shots, '01_title.png') });
  });

  await test('T2', '标题页控件默认值（难度/种子/选项/音效）', async () => {
    const ui = await page.evaluate(() => ({
      std: document.querySelector('input[name="difficulty"][value="standard"]').checked,
      radios: document.querySelectorAll('input[name="difficulty"]').length,
      seed: document.getElementById('seed-input').value,
      hc: document.getElementById('opt-high-contrast').checked,
      rf: document.getElementById('opt-reduced-flash').checked,
      cb: document.getElementById('opt-colorblind').checked,
      af: document.getElementById('opt-autofire').checked,
      mute: document.getElementById('btn-mute').textContent,
      startVisible: !document.getElementById('screen-title').hidden,
      canvas: [document.getElementById('game-canvas').width, document.getElementById('game-canvas').height]
    }));
    assert(ui.std, '默认标准难度');
    eq(ui.radios, 3, '三档难度');
    eq(ui.seed, '42', '默认种子 42');
    assert(!ui.hc && !ui.rf && !ui.cb && !ui.af, '四个选项默认未勾选');
    eq(ui.mute, '音效 开', '默认音效开');
    assert(ui.startVisible, '标题页可见');
    eq(ui.canvas.join('x'), '1280x720', '画布逻辑分辨率 1280x720');
  });

  await test('T3', 'Enter 开始一局，HUD 显示并推进', async () => {
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game.phase === 'playing', null, { timeout: 5000 });
    await page.waitForTimeout(700);
    const s = await state();
    eq(s.phase, 'playing', 'phase playing');
    assert(s.tick > 20, 'tick 推进 > 20 (got ' + s.tick + ')');
    eq(s.wave, 1, '第 1 波');
    eq(s.seed, 42, 'seed 42');
    eq(s.difficulty, 'standard', 'standard 难度');
    const hud = await page.evaluate(() => ({ hud: !document.getElementById('hud').hidden, wave: document.getElementById('hud-wave').textContent, title: document.getElementById('hud-wave-title').textContent, lives: document.getElementById('hud-lives').textContent, weapon: document.getElementById('hud-weapon').textContent }));
    assert(hud.hud, 'HUD 可见');
    assert(hud.wave.includes('第 1 / 10 波'), 'HUD 波次文本: ' + hud.wave);
    eq(hud.lives, '♥♥♥', 'HUD 生命 3');
    assert(hud.weapon.includes('Lv.1'), 'HUD 武器 Lv.1: ' + hud.weapon);
    await page.screenshot({ path: path.join(shots, '02_playing.png') });
  });

  await test('T4', '键盘 WASD/方向键移动与空格射击', async () => {
    const before = await state();
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(350);
    await page.keyboard.up('ArrowLeft');
    const afterL = await state();
    assert(afterL.player.x < before.player.x - 20, 'ArrowLeft 向左移动: ' + before.player.x + ' → ' + afterL.player.x);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyD');
    const afterR = await state();
    assert(afterR.player.x > afterL.player.x + 20, 'KeyD 向右移动: ' + afterL.player.x + ' → ' + afterR.player.x);
    const shotsBefore = (await state()).shots;
    await page.keyboard.down('Space');
    await page.waitForTimeout(600);
    await page.keyboard.up('Space');
    const afterFire = await state();
    assert(afterFire.shots > shotsBefore + 3, '空格连射 shots 增加: ' + shotsBefore + ' → ' + afterFire.shots);
  });

  await test('T5', '冲刺消耗充能、X 炸弹清零敌弹', async () => {
    const b = await state();
    eq(b.player.dashCharges, 2, '初始冲刺 2 充能');
    eq(b.player.bombs, 1, '初始炸弹 1');
    await page.keyboard.down('Shift');
    await page.waitForTimeout(120);
    await page.keyboard.up('Shift');
    const d = await state();
    assert(d.player.dashCharges < 2, '冲刺后充能减少: ' + d.player.dashCharges);
    const beforeBomb = await state();
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(150);
    const afterBomb = await state();
    eq(afterBomb.player.bombs, beforeBomb.player.bombs - 1, '炸弹数 -1');
    eq(afterBomb.counts.enemyBullets, 0, '炸弹清空敌弹');
  });

  await test('T6', 'P 暂停（ tick 停增）与恢复', async () => {
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(150);
    const t1 = (await state()).tick;
    await page.waitForTimeout(450);
    const t2 = (await state()).tick;
    eq(t2, t1, '暂停期间 tick 不变');
    const pauseShown = await page.evaluate(() => !document.getElementById('screen-pause').hidden);
    assert(pauseShown, '暂停面板可见');
    await page.screenshot({ path: path.join(shots, '03_pause.png') });
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(500);
    const t3 = (await state()).tick;
    assert(t3 > t2 + 15, '恢复后 tick 继续: ' + t2 + ' → ' + t3);
  });

  await test('T7', 'H 打开说明（暂停），Esc 关闭回到暂停面板，再 P 恢复', async () => {
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(150);
    assert(await page.evaluate(() => !document.getElementById('screen-help').hidden), '说明面板可见');
    await page.screenshot({ path: path.join(shots, '04_help.png') });
    const t1 = (await state()).tick;
    await page.waitForTimeout(350);
    eq((await state()).tick, t1, '说明打开时游戏暂停');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const ui = await page.evaluate(() => ({ help: document.getElementById('screen-help').hidden, pause: document.getElementById('screen-pause').hidden }));
    assert(ui.help, 'Esc 关闭说明');
    assert(!ui.pause, '回到暂停面板');
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(300);
    assert((await state()).tick > t1, 'P 恢复游戏');
  });

  await test('T8', 'M 静音、F 高对比、T 自动射击开关并落盘设置', async () => {
    await page.keyboard.press('KeyM');
    eq(await page.evaluate(() => document.getElementById('btn-mute').textContent), '音效 关', '静音文案');
    eq(await page.evaluate(() => window.__sg.settings().muted), true, 'settings.muted=true');
    await page.keyboard.press('KeyM');
    eq(await page.evaluate(() => window.__sg.settings().muted), false, '再按恢复音效');
    await page.keyboard.press('KeyF');
    assert(await page.evaluate(() => document.body.classList.contains('hc') && window.__sg.settings().highContrast), 'F 开启高对比 body.hc');
    await page.keyboard.press('KeyF');
    assert(await page.evaluate(() => !document.body.classList.contains('hc')), '再按 F 关闭高对比');
    await page.keyboard.press('KeyT');
    const af = await page.evaluate(() => ({ s: window.__sg.settings().autoFire, cb: document.getElementById('opt-autofire').checked, ls: localStorage.getItem('sg10175_settings') }));
    assert(af.s && af.cb, 'T 开启自动射击');
    assert(af.ls && af.ls.includes('"autoFire":true'), '设置写入 localStorage');
    await page.keyboard.press('KeyT');
    assert(!(await page.evaluate(() => window.__sg.settings().autoFire)), '再按 T 关闭');
    await page.screenshot({ path: path.join(shots, '05_after_toggles.png') });
  });

  await test('T9', '难度与种子选择生效并持久化', async () => {
    await page.evaluate(() => window.__sg.backToTitle());
    await page.waitForTimeout(150);
    await page.check('input[name="difficulty"][value="recruit"]');
    await page.fill('#seed-input', '10175');
    await page.dispatchEvent('#seed-input', 'change');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__game.phase === 'playing', null, { timeout: 5000 });
    const s = await state();
    eq(s.difficulty, 'recruit', '难度 recruit');
    eq(s.seed, 10175, '种子 10175');
    const ls = await page.evaluate(() => localStorage.getItem('sg10175_settings'));
    assert(ls.includes('"difficulty":"recruit"') && ls.includes('"seed":10175'), 'localStorage 持久化设置: ' + ls);
    await page.evaluate(() => window.__sg.backToTitle());
    await page.waitForTimeout(100);
    const ui = await page.evaluate(() => ({ r: document.querySelector('input[name="difficulty"][value="recruit"]').checked, seed: document.getElementById('seed-input').value }));
    assert(ui.r && ui.seed === '10175', '返回标题后 UI 保留设置');
  });

  await test('T10', 'autoPlay 标准难度 seed=42：结果页、战绩表、最高分、刷新后持久化', async () => {
    const r = await page.evaluate(() => window.__sg.autoPlay({ difficulty: 'standard', seed: 42, maxFrames: 60000 }));
    eq(r.result.victory, true, 'victory');
    eq(r.result.score, 120314, 'score');
    eq(r.result.rank, 'S', 'rank S');
    await page.waitForTimeout(300);
    const dom = await page.evaluate(() => ({ title: document.getElementById('res-title').textContent, rank: document.getElementById('res-rank').textContent, score: document.getElementById('res-score').textContent, rows: document.querySelectorAll('#history-table tbody tr').length, hist: window.__sg.history().length, best: window.__sg.best(), resShown: !document.getElementById('screen-result').hidden }));
    assert(dom.resShown, '结果页可见');
    assert(dom.title.includes('轨道突围成功'), '结果标题: ' + dom.title);
    eq(dom.rank, 'S', '结果评级 S');
    eq(dom.score, '120314', '结果得分文本');
    eq(dom.hist, 1, 'history 1 条');
    eq(dom.rows, 1, '战绩表 1 行');
    eq(dom.best.standard, 120314, 'best.standard');
    await page.screenshot({ path: path.join(shots, '06_result.png') });
    await page.reload();
    await page.waitForFunction(() => window.__SG_READY__ === true, null, { timeout: 20000 });
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => ({ bestLine: document.getElementById('title-best').textContent, hist: window.__sg.history().length, best: window.__sg.best() }));
    assert(after.bestLine.includes('标准 120314'), '刷新后标题最高分: ' + after.bestLine);
    eq(after.hist, 1, '刷新后 history 仍在');
    // 再跑一局让结果页出现，供 T11 导出
    await page.evaluate(() => window.__sg.autoPlay({ difficulty: 'standard', seed: 42, maxFrames: 60000 }));
    await page.waitForTimeout(300);
  });

  await test('T11', '导出战绩卡 PNG（1200×675）、本机战绩 CSV（BOM/9列）、本局回放 JSON', async () => {
    const [dl1] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#btn-export-card')]);
    const pngPath = path.join(out, 'export_card.png');
    await dl1.saveAs(pngPath);
    const png = fs.readFileSync(pngPath);
    assert(png.length > 20000, 'PNG 大小 > 20KB: ' + png.length);
    eq(png.slice(1, 4).toString('ascii'), 'PNG', 'PNG 魔数');
    eq(png.readUInt32BE(16), 1200, 'PNG 宽 1200');
    eq(png.readUInt32BE(20), 675, 'PNG 高 675');
    assert(dl1.suggestedFilename().startsWith('星港残响_战绩卡_') && dl1.suggestedFilename().endsWith('.png'), 'PNG 文件名: ' + dl1.suggestedFilename());

    const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#btn-export-csv')]);
    const csvPath = path.join(out, 'export_history.csv');
    await dl2.saveAs(csvPath);
    const csvRaw = fs.readFileSync(csvPath);
    eq(csvRaw[0], 0xEF, 'CSV 以 UTF-8 BOM 开头');
    const csv = csvRaw.toString('utf8');
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n').filter((x) => x.length);
    eq(lines[0], '时间,难度,结果,得分,击杀,命中率,最大连击,用时秒,评级', 'CSV 表头 9 列');
    assert(lines.length >= 3, 'CSV 至少 2 条数据行: ' + lines.length);
    assert(lines[1].includes('120314') && lines[1].includes('标准') && lines[1].endsWith(',S'), 'CSV 数据行含 120314/标准/S: ' + lines[1]);

    const [dl3] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#btn-save-replay')]);
    const repPath = path.join(out, 'export_replay.json');
    await dl3.saveAs(repPath);
    const rec = JSON.parse(fs.readFileSync(repPath, 'utf8'));
    eq(rec.seed, 42, 'replay.seed 42');
    eq(rec.frames, 12010, 'replay.frames 12010');
    eq(rec.masks.length, 12010, 'replay.masks 12010');
    eq(rec.stateHash, 'ff0d623f', 'replay.stateHash ff0d623f');
    eq(rec.result.score, 120314, 'replay.result.score 120314');
    assert(rec.picks.length === 9, 'replay.picks 9');
  });

  await test('T12', '导入回放 JSON 并 8× 速重放：末帧哈希一致（回放不写存档）', async () => {
    const before = await page.evaluate(() => window.__sg.history().length);
    await page.setInputFiles('#file-replay', path.join(out, 'export_replay.json'));
    await page.waitForFunction(() => { const r = window.__sg.replayState(); return r && r.done === true; }, null, { timeout: 240000 });
    await page.waitForTimeout(200);
    const ui = await page.evaluate(() => ({ sub: document.getElementById('res-sub').textContent, hash: window.__sg.replayState().hashMatch, hist: window.__sg.history().length, maskIdx: window.__sg.replayState().mi }));
    assert(ui.sub.includes('回放校验 通过（末帧哈希一致）'), '回放校验文本: ' + ui.sub);
    eq(ui.hash, true, 'hashMatch true');
    eq(ui.maskIdx, 12010, '全部 12010 masks 消费');
    eq(ui.hist, before, '回放不写入战绩');
    await page.screenshot({ path: path.join(shots, '07_replay_result.png') });
  });

  await test('T13', '375×812 窄屏：无横向溢出，开局后触屏摇杆与 3 个按钮可见可用', async () => {
    const mctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    const mp = await mctx.newPage();
    mp.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('[mobile] ' + m.text()); });
    mp.on('pageerror', (e) => pageErrors.push('[mobile] ' + e.message));
    await mp.goto(url);
    await mp.waitForFunction(() => window.__SG_READY__ === true, null, { timeout: 20000 });
    const over1 = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bodyW: document.body.scrollWidth }));
    assert(over1.sw <= over1.iw + 1 && over1.bodyW <= over1.iw + 1, '标题页横向溢出: ' + JSON.stringify(over1));
    await mp.click('#btn-start');
    await mp.waitForTimeout(400);
    const ui = await mp.evaluate(() => {
      const box = document.getElementById('touch-controls');
      const cs = getComputedStyle(box);
      const r = (id) => { const b = document.getElementById(id); const q = b.getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height), vis: getComputedStyle(b).display !== 'none' }; };
      return {
        phase: window.__game.snapshot().phase,
        display: cs.display, visibility: cs.visibility,
        zone: r('touch-zone'), fire: r('touch-fire'), dash: r('touch-dash'), bomb: r('touch-bomb'),
        sw: document.documentElement.scrollWidth, iw: window.innerWidth,
        scrollW: document.body.scrollWidth
      };
    });
    eq(ui.phase, 'playing', '开局后 phase=playing');
    assert(ui.display !== 'none' && ui.visibility !== 'hidden', '触屏控件容器应可见: ' + ui.display);
    assert(ui.zone.w >= 60 && ui.zone.h >= 60, '摇杆区尺寸可用: ' + JSON.stringify(ui.zone));
    for (const k of ['fire', 'dash', 'bomb']) assert(ui[k].vis && ui[k].w >= 36 && ui[k].h >= 28, `按钮 ${k} 可见可用: ` + JSON.stringify(ui[k]));
    assert(ui.sw <= ui.iw + 1 && ui.scrollW <= ui.iw + 1, '游玩中横向溢出: ' + JSON.stringify({ sw: ui.sw, iw: ui.iw, body: ui.scrollW }));
    await mp.screenshot({ path: path.join(shots, '08_mobile_375.png') });
    await mctx.close();
  });

  consoleErrors = consoleErrors.filter((e) => !/Failed to load resource/.test(e));
  const passed = results.filter((r) => r.ok).length;
  const report = {
    ok: passed === results.length && consoleErrors.length === 0 && pageErrors.length === 0,
    checkedAt: new Date().toISOString(),
    browser: 'Chromium ' + (await browser.version()),
    viewport: '1440x900', url: 'file://.../02_参考成品/index.html',
    tests: results, passed, failed: results.length - passed,
    consoleErrors, pageErrors
  };
  fs.writeFileSync(path.join(HERE, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(`e2e: ${passed} passed, ${results.length - passed} failed; consoleErrors=${consoleErrors.length}; pageErrors=${pageErrors.length}`);
  await browser.close();
  if (!report.ok) process.exitCode = 1;
}

main().catch(async (e) => {
  console.error('e2e fatal:', e);
  if (browser) await browser.close().catch(() => {});
  process.exitCode = 1;
});
