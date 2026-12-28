/* 星港残响 · 轨道突围 — entities.js：武器规格与弹丸构造（纯函数，无 DOM）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  var C = SG.core, PI = Math.PI;

  function weaponSpec(cfg, type, level) {
    var wd = cfg.weapons[type], lv = Math.max(1, Math.min(level, wd.levels.length));
    return {
      type: type, level: lv, name: wd.name, glyph: wd.glyph, spec: wd.levels[lv - 1],
      interval: wd.intervalFrames[lv - 1], speed: wd.speed || 0, turnRate: wd.turnRate || 0
    };
  }

  /* 按武器当前规格生成一轮子弹（不写入游戏，只返回对象数组）。 */
  function buildVolley(cfg, type, level, x, y) {
    var ws = weaponSpec(cfg, type, level), out = [], i, b;
    if (type === 'spread') {
      for (i = 0; i < ws.spec.bullets.length; i++) {
        b = ws.spec.bullets[i];
        var sp = 900;
        out.push({ x: x + b.ox, y: y - 18, vx: Math.sin(b.angle) * sp, vy: -Math.cos(b.angle) * sp,
          r: 4, dmg: ws.spec.dmg, pierce: 0, homing: 0, kind: 'spread' });
      }
    } else if (type === 'homing') {
      var sp2 = cfg.weapons.homing.speed, n = ws.spec.count, sprd = ws.spec.spread || 0;
      for (i = 0; i < n; i++) {
        var ox = n === 1 ? 0 : (i === 0 ? -sprd : sprd);
        out.push({ x: x + ox, y: y - 18, vx: 0, vy: -sp2, r: 4.5, dmg: ws.spec.dmg, pierce: 0,
          homing: cfg.weapons.homing.turnRate, kind: 'homing' });
      }
    } else if (type === 'pierce') {
      var sp3 = cfg.weapons.pierce.speed;
      out.push({ x: x, y: y - 20, vx: 0, vy: -sp3, r: 5.5, dmg: ws.spec.dmg, pierce: ws.spec.pierce,
        homing: 0, kind: 'pierce' });
    }
    return out;
  }

  function enemyName(cfg, type) { return cfg.enemies[type] ? cfg.enemies[type].name : type; }
  function isBossType(type) { return type === 'boss1' || type === 'boss2'; }
  function weaponMaxLevel(cfg, type) { var wd = cfg.weapons[type]; return wd && wd.levels ? wd.levels.length : 1; }
  function weaponLabel(cfg, type, level) {
    var wd = cfg.weapons[type];
    return wd ? (wd.glyph + ' ' + wd.name + ' Lv.' + level) : (type + ' Lv.' + level);
  }

  SG.Entities = { weaponSpec: weaponSpec, buildVolley: buildVolley, enemyName: enemyName, isBossType: isBossType,
    weaponMaxLevel: weaponMaxLevel, weaponLabel: weaponLabel };
})(typeof globalThis !== 'undefined' ? globalThis : window);
