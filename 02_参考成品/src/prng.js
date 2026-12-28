/* 星港残响 · 轨道突围 — prng.js：随机、哈希、纯函数与配置校验（零依赖、无 DOM）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function circleHit(ax, ay, ar, bx, by, br) {
    var dx = ax - bx, dy = ay - by, rr = ar + br;
    return dx * dx + dy * dy <= rr * rr;
  }
  function scoreForKill(baseScore, combo, scoreMult) {
    return Math.round(baseScore * combo * scoreMult);
  }
  function nextCombo(lastKillTick, tick, combo, windowFrames, maxCombo) {
    if (lastKillTick >= 0 && tick - lastKillTick <= windowFrames) return Math.min(maxCombo, combo + 1);
    return 1;
  }
  function clearBonus(elapsedFrames, fps, bonus, scoreMult) {
    var sec = elapsedFrames / fps;
    var raw = bonus.clearBase + Math.max(0, bonus.parSeconds - sec) * bonus.perSecond;
    return Math.round(raw * scoreMult);
  }
  function rankOf(normScore, rankCfg) {
    if (normScore >= rankCfg.S) return 'S';
    if (normScore >= rankCfg.A) return 'A';
    if (normScore >= rankCfg.B) return 'B';
    return 'C';
  }
  function formatTime(frames, fps) {
    var tenths = Math.round(frames * 10 / fps);
    var m = Math.floor(tenths / 600);
    var s = (tenths - m * 600) / 10;
    var ss = s < 10 ? '0' + s.toFixed(1) : s.toFixed(1);
    return m + ':' + ss;
  }
  function accuracyOf(shots, hits) {
    if (!shots) return 0;
    return clamp(hits / shots, 0, 1);
  }
  function csvEscape(v) {
    var s = String(v);
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  var CSV_HEADER = ['时间', '难度', '结果', '得分', '击杀', '命中率', '最大连击', '用时秒', '评级'];
  function buildCsv(records) {
    var lines = [CSV_HEADER.join(',')];
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      lines.push([
        r.time, r.difficulty, r.result, r.score, r.kills,
        (r.accuracy * 100).toFixed(1) + '%',
        r.maxCombo, r.seconds.toFixed(2), r.rank
      ].map(csvEscape).join(','));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }
  /* FNV-1a 32-bit，返回 8 位十六进制；用于回放末帧状态哈希一致性断言。 */
  function hashString(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function normalizeSeed(v, fallback) {
    var n = (typeof v === 'string' ? parseInt(v, 10) : Number(v));
    if (!isFinite(n)) n = fallback;
    n = Math.floor(Math.abs(n)) >>> 0;
    return n;
  }
  function weaponMaxLevel(cfg, type) {
    var w = cfg.weapons && cfg.weapons[type];
    return w && w.levels ? w.levels.length : 0;
  }
  function weaponLabel(cfg, type, level) {
    var w = cfg.weapons[type];
    return (w ? w.name : type) + ' Lv.' + level;
  }
  function validateStageConfig(cfg) {
    var errors = [];
    function need(cond, msg) { if (!cond) errors.push(msg); }
    need(!!cfg && !!cfg.meta, 'meta missing');
    need(!!cfg.canvas && cfg.canvas.w === 1280 && cfg.canvas.h === 720, 'canvas must be 1280x720');
    need(cfg.fps === 60, 'fps must be 60');
    need(!!cfg.player, 'player missing');
    need(!!cfg.enemies, 'enemies missing');
    need(!!cfg.weapons, 'weapons missing');
    need(Array.isArray(cfg.waves) && cfg.waves.length === 10, 'waves must be 10');
    need(!!(cfg.waves[4] && cfg.waves[4].boss) && !!(cfg.waves[9] && cfg.waves[9].boss), 'wave 5 and 10 must be bosses');
    var seen = {}, bossN = 0;
    for (var i = 0; i < cfg.waves.length; i++) {
      var w = cfg.waves[i];
      need(typeof w.id === 'number' && typeof w.title === 'string' && typeof w.maxFrames === 'number', 'wave ' + i + ' meta invalid');
      need(Array.isArray(w.spawns) && w.spawns.length > 0, 'wave ' + (i + 1) + ' spawns missing');
      for (var j = 0; j < w.spawns.length; j++) {
        var sp = w.spawns[j];
        need(!!cfg.enemies[sp.type], 'wave ' + (i + 1) + ' unknown enemy ' + sp.type);
        need(sp.count >= 1 && sp.xs.length === sp.count, 'wave ' + (i + 1) + ' spawn count/xs mismatch');
        need(sp.every > 0 || sp.count === 1, 'wave ' + (i + 1) + ' every=0 requires count=1');
        if (sp.type.length > 4 && sp.type.indexOf('boss') === 0) bossN++;
        seen[sp.type] = true;
      }
    }
    need(!!seen.scout && !!seen.swarm && !!seen.gunboat && !!seen.kamikaze && !!seen.escort, 'five enemy archetypes must appear in waves');
    need(!!seen.boss1 && !!seen.boss2, 'two bosses must appear in waves');
    need(bossN === 2, 'exactly two boss spawns expected');
    var wt = ['spread', 'homing', 'pierce'];
    for (var k = 0; k < wt.length; k++) {
      var wd = cfg.weapons[wt[k]];
      need(!!wd && Array.isArray(wd.levels) && wd.levels.length === 3, 'weapon ' + wt[k] + ' must have 3 levels');
      need(!!wd && Array.isArray(wd.intervalFrames) && wd.intervalFrames.length === 3, 'weapon ' + wt[k] + ' intervals invalid');
    }
    need(cfg.combo && cfg.combo.max === 5, 'combo max must be 5');
    need(cfg.difficulties && cfg.difficulties.recruit && cfg.difficulties.standard && cfg.difficulties.veteran, 'three difficulties required');
    need(cfg.difficulties.veteran.enemyHp > 1 && cfg.difficulties.veteran.enemyBulletSpeed > 1 && cfg.difficulties.veteran.scoreMult > 1, 'veteran modifiers invalid');
    need(cfg.rank && cfg.rank.S > cfg.rank.A && cfg.rank.A > cfg.rank.B, 'rank thresholds invalid');
    need(cfg.export && cfg.export.cardW === 1200 && cfg.export.cardH === 675, 'export card size invalid');
    return errors;
  }
  SG.core = {
    mulberry32: mulberry32, clamp: clamp, circleHit: circleHit,
    scoreForKill: scoreForKill, nextCombo: nextCombo, clearBonus: clearBonus,
    rankOf: rankOf, formatTime: formatTime, accuracyOf: accuracyOf,
    csvEscape: csvEscape, CSV_HEADER: CSV_HEADER, buildCsv: buildCsv,
    hashString: hashString, normalizeSeed: normalizeSeed,
    weaponMaxLevel: weaponMaxLevel, weaponLabel: weaponLabel,
    validateStageConfig: validateStageConfig
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
