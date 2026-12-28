/* 星港残响 · 轨道突围 — main.js：DOM 界面、输入、主循环、存档与导出（零依赖、file:// 可运行）。 */
(function () {
  'use strict';
  var SG = window.SG, cfg = SG.CONFIG, C = SG.core;
  var audio = new SG.Audio();
  var game = new SG.Game(cfg);
  var canvas = document.getElementById('game-canvas');
  var ctx = canvas.getContext('2d', { alpha: false });
  var STEP = 1000 / 60;

  var DEFAULT_SETTINGS = { difficulty: 'standard', seed: 42, muted: false, highContrast: false, reducedFlash: false, colorblind: false, autoFire: false };
  var settings = Object.assign({}, DEFAULT_SETTINGS, SG.Storage.load('settings', {}));
  var history = SG.Storage.load('history', []);
  if (!Array.isArray(history)) history = [];
  var best = SG.Storage.load('best', { recruit: 0, standard: 0, veteran: 0 }) || { recruit: 0, standard: 0, veteran: 0 };

  function $(id) { return document.getElementById(id); }
  var keys = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false };
  var touch = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false };
  var paused = false, helpOpen = false, upgradeShown = false, resultShown = false, runRecorded = false;
  var replay = null;
  var lastTs = 0, acc = 0, frameMsAvg = 0, perfAcc = 0, perfN = 0, perfT0 = 0;
  var prev = { lives: 3, kills: 0, shots: 0, bombs: 1, weapon: 'spread', weaponLevels: {}, phase: 'title', bossPhase: 0 };

  function saveSettings() { SG.Storage.save('settings', settings); }
  function fmtTime(frames) { return C.formatTime(frames, 60); }
  function fmtStamp(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  function fmtDateTime(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function downloadBlob(name, blob) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function hide(id) { var el = $(id); if (el) el.hidden = true; }
  function show(id) { var el = $(id); if (el) el.hidden = false; }

  function applySettingsToUI() {
    var radios = document.querySelectorAll('input[name="difficulty"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = radios[i].value === settings.difficulty;
    $('seed-input').value = String(settings.seed);
    $('opt-high-contrast').checked = !!settings.highContrast;
    $('opt-reduced-flash').checked = !!settings.reducedFlash;
    $('opt-colorblind').checked = !!settings.colorblind;
    $('opt-autofire').checked = !!settings.autoFire;
    $('btn-mute').textContent = '音效 ' + (settings.muted ? '关' : '开');
    document.body.classList.toggle('hc', !!settings.highContrast);
    audio.muted = !!settings.muted;
  }
  function readSettingsFromUI() {
    var radios = document.querySelectorAll('input[name="difficulty"]');
    for (var i = 0; i < radios.length; i++) if (radios[i].checked) settings.difficulty = radios[i].value;
    settings.seed = C.normalizeSeed($('seed-input').value, cfg.meta.defaultSeed);
    $('seed-input').value = String(settings.seed);
    settings.highContrast = $('opt-high-contrast').checked;
    settings.reducedFlash = $('opt-reduced-flash').checked;
    settings.colorblind = $('opt-colorblind').checked;
    settings.autoFire = $('opt-autofire').checked;
    saveSettings();
  }
  function updateBestLine() {
    $('title-best').textContent = '最高分：新兵 ' + (best.recruit || 0) + ' · 标准 ' + (best.standard || 0) + ' · 老兵 ' + (best.veteran || 0);
  }

  function clearKeys() { keys = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false }; }
  function resetPrev() {
    var pl = game.player;
    prev = { lives: pl ? pl.lives : 0, kills: 0, shots: 0, bombs: pl ? pl.bombs : 0, weapon: pl ? pl.weapon : 'spread', weaponLevels: pl ? Object.assign({}, pl.weaponLevels) : {}, phase: game.phase, bossPhase: 0 };
  }

  function startRun(difficulty, seed) {
    hide('screen-title'); hide('screen-result'); hide('screen-upgrade'); hide('screen-pause');
    replay = null; paused = false; upgradeShown = false; resultShown = false; runRecorded = false; acc = 0; lastTs = 0;
    hide('history-wrap') ; if ($('history-wrap')) $('history-wrap').hidden = false;
    show('hud');
    game.startRun({ difficulty: difficulty, seed: seed });
    resetPrev();
    audio.unlock(); audio.bossAlarm();
    $('btn-pause').textContent = '暂停 P';
  }
  function backToTitle() {
    replay = null; paused = false; upgradeShown = false; resultShown = false;
    game.phase = 'title'; game.result = null; game.pendingUpgrade = null; game._resetLists();
    hide('hud'); hide('screen-result'); hide('screen-upgrade'); hide('screen-pause'); hide('screen-help'); helpOpen = false;
    show('screen-title'); updateBestLine();
    $('btn-pause').textContent = '暂停 P';
  }
  function togglePause() {
    if (replay || (game.phase !== 'playing' && game.phase !== 'paused')) return;
    paused = !paused;
    if (paused) { clearKeys(); show('screen-pause'); } else { hide('screen-pause'); hide('screen-help'); helpOpen = false; lastTs = 0; }
    $('btn-pause').textContent = paused ? '继续 P' : '暂停 P';
  }
  function toggleHelp() {
    if (helpOpen) { hide('screen-help'); helpOpen = false; if (game.phase === 'playing' && paused) show('screen-pause'); return; }
    if (game.phase === 'playing' && !replay && !paused) { paused = true; clearKeys(); $('btn-pause').textContent = '继续 P'; }
    hide('screen-pause'); show('screen-help'); helpOpen = true;
  }
  function toggleMute() { settings.muted = !settings.muted; audio.muted = settings.muted; saveSettings(); applySettingsToUI(); }

  function chooseUpgradeIndex(idx) {
    if (!game.pendingUpgrade || idx < 0 || idx >= game.pendingUpgrade.offers.length) return;
    game.chooseUpgrade(idx);
    hide('screen-upgrade'); upgradeShown = false;
    audio.unlock(); audio.upgrade();
    resetPrev();
  }
  function renderUpgradeScreen() {
    var p = game.pendingUpgrade; if (!p) return;
    $('upgrade-wave').textContent = String(p.wave);
    $('upgrade-bonus').textContent = '波次肃清奖励 +' + p.bonus + ' 分 · 选一项强化后进入第 ' + (p.wave + 1) + ' 波';
    var wrap = $('upgrade-cards'); wrap.innerHTML = '';
    for (var i = 0; i < p.offers.length; i++) {
      (function (i2) {
        var o = p.offers[i2], btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'card'; btn.dataset.idx = String(i2);
        btn.innerHTML = '<span class="card-no">' + (i2 + 1) + '</span><span class="card-kind">' + (o.kind === 'weapon' ? '武器强化' : (o.kind === 'life' ? '装甲修复' : (o.kind === 'bomb' ? '爆破弹补给' : '情报奖励'))) + '</span><strong>' + o.label + '</strong><p>' + o.desc + '</p>';
        btn.addEventListener('click', function () { audio.click(); chooseUpgradeIndex(i2); });
        wrap.appendChild(btn);
      })(i);
    }
    show('screen-upgrade'); upgradeShown = true;
  }

  function historyRow(r) {
    return '<tr><td>' + r.time + '</td><td>' + r.difficulty + '</td><td>' + r.result + '</td><td>' + r.score + '</td><td>' + r.rank + '</td><td>' + r.kills + '</td><td>' + (r.accuracy * 100).toFixed(1) + '%</td></tr>';
  }
  function renderHistoryTable() {
    var tb = document.querySelector('#history-table tbody'); if (!tb) return;
    tb.innerHTML = history.slice().reverse().map(historyRow).join('');
  }
  function showResult(g, isReplay, hashMatch) {
    var r = g.result; if (!r) return;
    if (!isReplay && !runRecorded) {
      runRecorded = true;
      var rec = { time: fmtDateTime(new Date()), difficulty: r.difficultyLabel, result: r.victory ? '胜利' : '失败', score: r.score, kills: r.kills, accuracy: r.accuracy, maxCombo: r.maxCombo, seconds: r.seconds, rank: r.rank, seed: r.seed };
      history.push(rec); if (history.length > cfg.export.historyMax) history = history.slice(history.length - cfg.export.historyMax);
      SG.Storage.save('history', history);
      if (r.score > (best[r.difficulty] || 0)) { best[r.difficulty] = r.score; SG.Storage.save('best', best); }
    }
    $('res-title').textContent = r.victory ? '轨道突围成功 · 星港已守住' : '任务失败 · 残舰返航';
    var sub = '难度 ' + r.difficultyLabel + ' · 用时 ' + fmtTime(r.elapsedFrames) + ' · 到达第 ' + r.waveReached + ' / ' + cfg.waves.length + ' 波 · 种子 ' + r.seed;
    if (isReplay) sub += ' · 回放校验 ' + (hashMatch ? '通过（末帧哈希一致）' : '失败（哈希不一致）');
    $('res-sub').textContent = sub;
    $('res-rank').textContent = r.rank;
    $('res-score').textContent = String(r.score);
    $('res-kills').textContent = String(r.kills);
    $('res-acc').textContent = (r.accuracy * 100).toFixed(1) + '%';
    $('res-combo').textContent = 'x' + r.maxCombo;
    $('res-time').textContent = fmtTime(r.elapsedFrames);
    $('res-wave').textContent = r.waveReached + ' / ' + cfg.waves.length;
    renderHistoryTable();
    hide('hud'); hide('screen-upgrade'); show('screen-result');
    resultShown = true;
    if (isReplay) { /* 回放不写存档 */ }
    else if (r.victory) audio.win(); else audio.lose();
  }

  /* ---- 输入合并与事件音效 ---- */
  function mergedInput() {
    return {
      left: !!(keys.left || touch.left), right: !!(keys.right || touch.right),
      up: !!(keys.up || touch.up), down: !!(keys.down || touch.down),
      fire: !!(keys.fire || touch.fire || settings.autoFire),
      dash: !!(keys.dash || touch.dash), bomb: !!(keys.bomb || touch.bomb)
    };
  }
  function detectEvents() {
    var pl = game.player;
    if (game.stats.kills > prev.kills) audio.explode(false);
    if (pl.lives < prev.lives) audio.hurt();
    if (game.stats.shots > prev.shots) audio.shoot(pl.weapon);
    if (pl.bombs > prev.bombs || JSON.stringify(pl.weaponLevels) !== JSON.stringify(prev.weaponLevels) || pl.lives > prev.lives) audio.pickup();
    prev.kills = game.stats.kills; prev.shots = game.stats.shots; prev.lives = pl.lives; prev.bombs = pl.bombs;
    prev.weaponLevels = Object.assign({}, pl.weaponLevels); prev.weapon = pl.weapon;
  }

  var bossNames = { boss1: '刻耳柏洛斯', boss2: '赫利俄斯' };
  function updateHud(g) {
    if (g.phase === 'title' || g.phase === 'result') { hide('hud'); return; }
    show('hud');
    $('hud-score').textContent = String(g.stats.score);
    $('hud-combo').textContent = 'x' + g.stats.combo;
    $('hud-wave').textContent = '第 ' + (g.waveIndex + 1) + ' / ' + cfg.waves.length + ' 波';
    $('hud-wave-title').textContent = g.waveTitle;
    $('hud-lives').textContent = g.player.lives > 0 ? '♥'.repeat(g.player.lives) : '—';
    $('hud-weapon').textContent = SG.Entities.weaponLabel(cfg, g.player.weapon, g.player.weaponLevels[g.player.weapon] || 1);
    $('hud-bombs').textContent = 'x' + g.player.bombs;
    var boss = null;
    for (var i = 0; i < g.enemies.length; i++) if (SG.Entities.isBossType(g.enemies[i].type)) boss = g.enemies[i];
    if (boss) {
      show('boss-bar'); $('boss-name').textContent = bossNames[boss.type] + ' · ' + (SG.Entities.bossPhase ? '' : '') + (SG.AI.bossPhase(boss) === 1 ? 'I' : (SG.AI.bossPhase(boss) === 2 ? 'II' : 'III')) + ' 阶段';
      $('boss-fill').style.width = Math.max(0, Math.min(100, boss.hp / boss.hpMax * 100)) + '%';
      $('boss-bar').dataset.boss = boss.type;
    } else { hide('boss-bar'); $('boss-bar').dataset.boss = ''; }
  }
  function updatePerf(now) {
    perfAcc += now - perfT0; perfN++; perfT0 = now;
    if (perfN >= 30) {
      var avg = game.perf.frames ? game.perf.totalMs / game.perf.frames : 0;
      $('perf-line').textContent = '逻辑均值 ' + avg.toFixed(3) + ' ms/帧 · 单批峰值 ' + game.perf.maxMs.toFixed(1) + ' ms · 画布渲染 ' + frameMsAvg.toFixed(1) + ' ms/帧 · 固定步长 60 Hz';
      perfAcc = 0; perfN = 0;
    }
  }

  function render() {
    var g = displayGame();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    SG.Render.draw(g, ctx, { colorblind: settings.colorblind, highContrast: settings.highContrast, reducedFlash: settings.reducedFlash || !!replay });
    updateHud(g);
  }
  function displayGame() { return replay ? replay.g : game; }

  function frame(ts) {
    requestAnimationFrame(frame);
    var perfStart = performance.now();
    var dt = lastTs ? Math.min(120, ts - lastTs) : STEP; lastTs = ts;
    if (replay && !replay.done) stepReplay();
    else if (!replay && !paused && !helpOpen && game.phase === 'playing') {
      acc += dt; var steps = 0;
      while (acc >= STEP && steps < 5 && game.phase === 'playing') {
        game.input = mergedInput();
        game.advance(1); acc -= STEP; steps++;
        detectEvents();
        if (game.phase === 'upgrade') { hide('hud'); renderUpgradeScreen(); audio.unlock(); audio.upgrade(); break; }
        if (game.phase === 'result') { showResult(game, false); break; }
      }
      if (acc > STEP * 6) acc = 0;
    } else if (replay && replay.done && !resultShown) {
      /* handled in stepReplay */
    }
    render();
    var el = performance.now() - perfStart;
    frameMsAvg = frameMsAvg * 0.9 + el * 0.1;
    updatePerf(ts);
  }

  /* ---- 回放 ---- */
  function startReplay(data) {
    if (!data || !data.masks) return false;
    audio.unlock(); hide('screen-title'); hide('screen-result'); hide('screen-upgrade'); hide('screen-pause');
    var rg = new SG.Game(cfg);
    rg.startRun({ seed: data.seed, difficulty: data.difficulty });
    replay = { data: data, g: rg, mi: 0, pi: 0, done: false, hashMatch: null };
    paused = false; upgradeShown = false; resultShown = false; runRecorded = true; acc = 0; lastTs = 0;
    show('hud'); resetPrev();
    return true;
  }
  function stepReplay() {
    var r = replay, g = r.g;
    for (var k = 0; k < 8 && !r.done; k++) {
      if (g.phase === 'playing') {
        var m = r.data.masks && r.mi < r.data.masks.length ? r.data.masks[r.mi] : 0; r.mi++;
        g.input = SG.Replay.inputFromMask(m); g.advance(1);
      } else if (g.phase === 'upgrade') {
        var pick = r.data.picks && r.pi < r.data.picks.length ? r.data.picks[r.pi] : 0; r.pi++;
        g.chooseUpgrade(pick);
      } else if (g.phase === 'result') {
        r.done = true; r.hashMatch = g.stateHash() === r.data.stateHash;
        showResult(g, true, r.hashMatch);
      }
    }
  }

  /* ---- 导出 ---- */
  function exportCard() {
    var g = displayGame(), r = g.result; if (!r) return;
    var c = document.createElement('canvas'); c.width = cfg.export.cardW; c.height = cfg.export.cardH;
    var cctx = c.getContext('2d');
    var meta = { wavesTotal: cfg.waves.length, historyMax: cfg.export.historyMax, version: cfg.meta.game + ' v' + cfg.meta.version };
    SG.Render.drawCard(r, history, meta, cctx);
    c.toBlob(function (blob) { if (blob) downloadBlob('星港残响_战绩卡_' + fmtStamp(new Date()) + '.png', blob); }, 'image/png');
    audio.click();
  }
  function exportCsv() {
    if (!history.length) { $('perf-line').textContent = '暂无战绩可导出：先完成一局。'; return; }
    downloadBlob('星港残响_战绩_' + fmtStamp(new Date()) + '.csv', new Blob([C.buildCsv(history)], { type: 'text/csv;charset=utf-8' }));
    audio.click();
  }
  function saveReplay() {
    var g = displayGame();
    var data = SG.Replay.record(g, { createdAt: new Date().toISOString() });
    downloadBlob('星港残响_回放_' + data.seed + '_' + fmtStamp(new Date()) + '.json', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    audio.click();
  }

  /* ---- DOM 绑定 ---- */
  function bind(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); }
  bind('btn-start', 'click', function () { audio.click(); readSettingsFromUI(); startRun(settings.difficulty, settings.seed); });
  bind('btn-seed-roll', 'click', function () {
    var s = Math.floor(Math.random() * 999999) + 1; $('seed-input').value = String(s); audio.click();
  });
  bind('btn-help', 'click', toggleHelp);
  bind('btn-help-close', 'click', toggleHelp);
  bind('btn-mute', 'click', toggleMute);
  bind('btn-pause', 'click', togglePause);
  bind('btn-pause-resume', 'click', function () { if (paused) togglePause(); });
  bind('btn-pause-restart', 'click', function () { paused = false; hide('screen-pause'); startRun(settings.difficulty, settings.seed); });
  bind('btn-pause-title', 'click', backToTitle);
  bind('btn-replay-demo', 'click', function () { audio.click(); if (SG.DEMO_REPLAY) startReplay(SG.DEMO_REPLAY); });
  bind('file-replay', 'change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var data = JSON.parse(String(rd.result));
        if (!data || !Array.isArray(data.masks) || typeof data.seed !== 'number' || typeof data.frames !== 'number') {
          $('perf-line').textContent = '回放文件格式不正确：缺少 seed / frames / masks'; return;
        }
        hide('screen-title'); startReplay(data);
      } catch (err) { $('perf-line').textContent = '回放文件不是有效 JSON：' + err.message; }
    };
    rd.readAsText(f, 'utf-8');
    e.target.value = '';
  });
  bind('btn-restart', 'click', function () { audio.click(); startRun(game.difficulty, settings.seed); });
  bind('btn-title', 'click', function () { audio.click(); backToTitle(); });
  bind('btn-export-card', 'click', exportCard);
  bind('btn-export-csv', 'click', exportCsv);
  bind('btn-save-replay', 'click', saveReplay);
  ['opt-high-contrast', 'opt-reduced-flash', 'opt-colorblind', 'opt-autofire'].forEach(function (id) {
    bind(id, 'change', function () { readSettingsFromUI(); applySettingsToUI(); });
  });
  bind('seed-input', 'change', function () { settings.seed = C.normalizeSeed($('seed-input').value, cfg.meta.defaultSeed); $('seed-input').value = String(settings.seed); saveSettings(); });

  /* 触屏：左侧拖动移动 + 右下按钮 */
  (function initTouch() {
    var zone = $('touch-zone'), knob = $('touch-knob');
    if (!zone) return;
    var touchId = null, cx = 0, cy = 0, R = 46;
    function setDir(dx, dy) {
      var l = dx < -0.28, r = dx > 0.28, u = dy < -0.28, d = dy > 0.28;
      touch.left = l; touch.right = r; touch.up = u; touch.down = d;
      if (knob) { knob.style.transform = 'translate(' + Math.round(dx * R) + 'px,' + Math.round(dy * R) + 'px)'; }
    }
    zone.addEventListener('pointerdown', function (e) {
      if (touchId !== null) return; touchId = e.pointerId;
      var rc = zone.getBoundingClientRect(); cx = rc.left + rc.width / 2; cy = rc.top + rc.height / 2;
      try { zone.setPointerCapture(e.pointerId); } catch (err) {}
      move(e); e.preventDefault();
    });
    function move(e) {
      if (e.pointerId !== touchId) return;
      var dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R;
      var len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
      setDir(dx, dy);
    }
    zone.addEventListener('pointermove', move);
    function up(e) { if (e.pointerId !== touchId) return; touchId = null; setDir(0, 0); }
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    function hold(id, key) {
      var el = $(id); if (!el) return;
      el.addEventListener('pointerdown', function (e) { touch[key] = true; try { el.setPointerCapture(e.pointerId); } catch (err) {} e.preventDefault(); });
      var rel = function () { touch[key] = false; };
      el.addEventListener('pointerup', rel); el.addEventListener('pointercancel', rel); el.addEventListener('pointerleave', function (e) { if (e.buttons === 0) touch[key] = false; });
    }
    hold('touch-fire', 'fire'); hold('touch-dash', 'dash'); hold('touch-bomb', 'bomb');
  })();

  /* 键盘 */
  var KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'fire', KeyJ: 'fire', ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash', KeyX: 'bomb', KeyL: 'bomb' };
  window.addEventListener('keydown', function (e) {
    var code = e.code;
    if (code === 'ShiftLeft' || code === 'ShiftRight') code = 'ShiftLeft';
    if (KEYS[code]) {
      if (game.phase === 'playing' && !paused && !helpOpen && !replay) { if (!e.repeat) keys[KEYS[code]] = true; e.preventDefault(); }
      return;
    }
    if (e.repeat) return;
    if (code === 'KeyP' || code === 'Escape') { e.preventDefault(); if (helpOpen) toggleHelp(); else togglePause(); return; }
    if (code === 'KeyM') { toggleMute(); return; }
    if (code === 'KeyH') { e.preventDefault(); toggleHelp(); return; }
    if (code === 'KeyT') { settings.autoFire = !settings.autoFire; saveSettings(); applySettingsToUI(); return; }
    if (code === 'KeyF') { settings.highContrast = !settings.highContrast; saveSettings(); applySettingsToUI(); return; }
    if (code === 'Enter' && game.phase === 'title' && !helpOpen && !replay) { readSettingsFromUI(); startRun(settings.difficulty, settings.seed); return; }
    if (code === 'KeyR' && game.phase === 'result' && !replay) { startRun(game.difficulty, settings.seed); return; }
    if (game.phase === 'upgrade' && game.pendingUpgrade && !replay) {
      var n = code === 'Digit1' ? 0 : (code === 'Digit2' ? 1 : (code === 'Digit3' ? 2 : -1));
      if (n >= 0) { chooseUpgradeIndex(n); }
    }
  });
  window.addEventListener('keyup', function (e) {
    var code = e.code;
    if (code === 'ShiftLeft' || code === 'ShiftRight') code = 'ShiftLeft';
    if (KEYS[code]) keys[KEYS[code]] = false;
  });
  window.addEventListener('blur', function () { clearKeys(); if (game.phase === 'playing' && !paused && !helpOpen && !replay) togglePause(); });

  /* 对外接口（自动化验收与回放用） */
  window.__game = game;
  window.__sg = {
    game: game,
    cfg: cfg,
    settings: function () { return settings; },
    history: function () { return history; },
    best: function () { return best; },
    startRun: function (opts) { opts = opts || {}; settings.difficulty = opts.difficulty || settings.difficulty; settings.seed = C.normalizeSeed(opts.seed, cfg.meta.defaultSeed); readSettingsFromUI(); startRun(settings.difficulty, settings.seed); return game.snapshot(); },
    autoPlay: function (opts) {
      replay = null; paused = false; hide('screen-title'); hide('screen-result'); hide('screen-upgrade'); hide('screen-pause'); show('hud');
      runRecorded = false; resultShown = false;
      var r = game.autoPlay(opts || {});
      resetPrev(); detectEvents();
      if (game.phase === 'result') showResult(game, false);
      return r;
    },
    startReplay: startReplay,
    chooseUpgrade: chooseUpgradeIndex,
    exportCard: exportCard, exportCsv: exportCsv, saveReplay: saveReplay,
    backToTitle: backToTitle,
    replayState: function () { return replay; }
  };
  window.__SG_READY__ = true;

  /* 初始化 */
  applySettingsToUI();
  updateBestLine();
  game.phase = 'title';
  perfT0 = performance.now();
  requestAnimationFrame(frame);
})();
