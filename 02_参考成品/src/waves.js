/* 星港残响 · 轨道突围 — waves.js：波次展开与波间强化选项（纯函数，无 DOM）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};

  function buildQueue(waveCfg) {
    var q = [];
    for (var s = 0; s < waveCfg.spawns.length; s++) {
      var sp = waveCfg.spawns[s];
      for (var k = 0; k < sp.count; k++) q.push({ f: sp.startF + k * sp.every, type: sp.type, x: sp.xs[k] });
    }
    q.sort(function (a, b) { return a.f - b.f; });
    return q;
  }

  function isBossWave(waveCfg) { return !!waveCfg.boss; }

  function weaponDesc(cfg, type, level) {
    var wd = cfg.weapons[type], lv = wd.levels[level - 1];
    if (type === 'spread') return '一次 ' + lv.bullets.length + ' 发扇形弹幕，单发伤害 ' + lv.dmg + '，间隔 ' + wd.intervalFrames[level - 1] + ' 帧';
    if (type === 'homing') return '发射 ' + lv.count + ' 枚追踪弹，单发伤害 ' + lv.dmg + '，间隔 ' + wd.intervalFrames[level - 1] + ' 帧';
    return '穿透弹，伤害 ' + lv.dmg + '，可穿透 ' + lv.pierce + ' 个目标，间隔 ' + wd.intervalFrames[level - 1] + ' 帧';
  }

  /* 波间三选一：未满级的武器强化优先，不足 3 项时补入补给与保底项。 */
  function upgradeOffers(cfg, levels, curLives) {
    var out = [], order = cfg.upgrade.order, i;
    for (i = 0; i < order.length; i++) {
      var t = order[i], max = cfg.weapons[t].levels.length;
      var next = Math.max(1, (levels[t] || 0) + 1);
      if (next <= max) {
        out.push({ kind: 'weapon', type: t, level: next, label: cfg.weapons[t].glyph + ' ' + cfg.weapons[t].name + ' Lv.' + next, desc: weaponDesc(cfg, t, next) });
      }
    }
    var utils = cfg.upgrade.utility;
    for (i = 0; i < utils.length && out.length < 3; i++) {
      var u = utils[i];
      if (u.kind === 'life' && curLives >= (cfg.player.maxLives || 4)) continue;
      out.push({ kind: u.kind, label: u.label, desc: u.desc });
    }
    if (out.length < 3) out.push({ kind: 'score', label: '情报分析', desc: '立即获得 1500 分' });
    return out.slice(0, 3);
  }

  function totalEnemies(waveCfg) {
    var n = 0;
    for (var i = 0; i < waveCfg.spawns.length; i++) n += waveCfg.spawns[i].count;
    return n;
  }

  SG.Waves = { buildQueue: buildQueue, isBossWave: isBossWave, upgradeOffers: upgradeOffers, weaponDesc: weaponDesc, totalEnemies: totalEnemies };
})(typeof globalThis !== 'undefined' ? globalThis : window);
