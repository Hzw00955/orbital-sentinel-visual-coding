/* 星港残响 · 轨道突围 — ai.js：敌机行为、Boss 阶段与确定性自动演示输入（无 DOM、无 Math.random）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  var C = SG.core, PI = Math.PI;

  function eb(game, x, y, angle, speed, kind, r) {
    if (game.enemyBullets.length >= game.cfg.limits.enemyBullets) return;
    game.enemyBullets.push({ x: x, y: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: r || 4.5, kind: kind || 'aimed', life: 0 });
  }
  function aimed(game, e, count, spread, speed, kind) {
    var p = game.player;
    var a0 = Math.atan2(p.y - e.y, p.x - e.x);
    for (var i = 0; i < count; i++) {
      var a = a0 + (i - (count - 1) / 2) * spread;
      eb(game, e.x, e.y + e.r * 0.4, a, speed, kind || 'aimed', 4.5);
    }
  }
  function fanUp(game, e, count, spread, speed, kind) {
    for (var i = 0; i < count; i++) {
      var a = PI / 2 + (i - (count - 1) / 2) * spread;
      eb(game, e.x, e.y + e.r * 0.5, a, speed, kind || 'fan', 4.5);
    }
  }
  function ring(game, e, count, speed, offset, kind, r) {
    for (var i = 0; i < count; i++) {
      var a = offset + i * (2 * PI / count);
      eb(game, e.x, e.y, a, speed, kind || 'ring', r || 5);
    }
  }
  function boss1Phase(e) { return e.hp / e.hpMax > 0.5 ? 1 : 2; }
  function boss2Phase(e) { var f = e.hp / e.hpMax; return f > 0.65 ? 1 : (f > 0.3 ? 2 : 3); }
  function bossPhase(e) { return e.type === 'boss1' ? boss1Phase(e) : (e.type === 'boss2' ? boss2Phase(e) : 0); }

  function updateEnemies(game) {
    var cfg = game.cfg, p = game.player, dt = 1 / game.FPS, W = game.W, H = game.H;
    var list = game.enemies;
    for (var i = list.length - 1; i >= 0; i--) {
      var e = list[i];
      if (e.dead) continue;
      e.age += 1;
      if (e.hitFlash > 0) e.hitFlash--;
      var def = cfg.enemies[e.type], sp = game.diff.enemyBulletSpeed;
      if (e.type === 'scout') {
        e.y += e.speed * dt;
        e.x += e.vx * dt;
        if (e.x < 40 || e.x > W - 40) e.vx = -e.vx;
        e.fireTimer -= 1;
        if (e.fireTimer <= 0 && e.y < p.y - 60 && e.y > 20) { e.fireTimer = e.fireFrames; aimed(game, e, 1, 0, 190 * sp, 'aimed'); }
      } else if (e.type === 'swarm') {
        e.y += e.speed * dt;
        e.x = e.baseX + Math.sin((e.age + e.phase) * (def.freq || 0.045)) * (def.amp || 60);
      } else if (e.type === 'gunboat') {
        if (e.y < 150) e.y += e.speed * dt; else e.y = 150 + Math.sin(e.age * 0.02) * 8;
        e.fireTimer -= 1;
        if (e.fireTimer <= 0 && e.y >= 140) {
          e.fireTimer = e.fireFrames;
          aimed(game, e, 3, 0.24, 240 * sp, 'aimed');
          if (e.shots % 4 === 3) ring(game, e, 6, 190 * sp, e.age * 0.02, 'ring');
          e.shots += 1;
        }
      } else if (e.type === 'kamikaze') {
        var dx = (p.x + p.vx * 12) - e.x;
        e.x += C.clamp(dx * 0.085, -e.homingSpeed * dt, e.homingSpeed * dt);
        e.y += e.speed * dt;
        var dd = Math.hypot(p.x - e.x, p.y - e.y);
        if (dd < e.r + 30 || e.y > H - 90) { game.explodeKamikaze(e); continue; }
      } else if (e.type === 'escort') {
        if (e.y < 200) e.y += e.speed * dt; else e.y = 200 + Math.sin(e.age * 0.025 + e.x * 0.01) * 10;
        e.x = e.baseX + Math.sin(e.age * 0.012 + e.phase) * 90;
        for (var qd = 0; qd < e.dots.length; qd++) e.dots[qd].angle += 0.03;
        e.fireTimer -= 1;
        if (e.fireTimer <= 0 && e.y >= 190) {
          e.fireTimer = e.fireFrames;
          aimed(game, e, 2, 0.32, 215 * sp, 'aimed');
        }
      } else if (e.type === 'boss1') {
        var ph1 = boss1Phase(e);
        if (e.y < 130) e.y += e.speed * dt; else e.y = 130 + Math.sin(e.age * 0.018) * 10;
        e.x = W / 2 + Math.sin(e.age * 0.01) * 190;
        e.fireTimer -= 1;
        if (e.fireTimer <= 0) {
          if (e.next === 1) { fanUp(game, e, 15, 0.115, 215 * sp, 'fan'); e.fireTimer = 90; e.next = 2; }
          else if (e.next === 2) { for (var k = 0; k < 4; k++) fanUp(game, e, 5, 0.1, 225 * sp, 'fan'); e.x = e.x; e.fireTimer = 45; e.next = 3; }
          else { aimed(game, e, 3, 0.22, 250 * sp, 'aimed'); e.fireTimer = 26; e.next = 1; }
        }
        if (ph1 === 2) {
          e.customTimer -= 1;
          if (e.customTimer <= 0) {
            e.customTimer = 420;
            for (var s = 0; s < 2; s++) { eb(game, e.x, e.y, PI / 2 + (s === 0 ? 0.3 : -0.3), 80 * sp, 'aimed', 6); }
            game.spawnEnemy('swarm', e.x + (game.rng() < 0.5 ? -90 : 90), e.y + 10, { falling: true });
          }
        }
      } else if (e.type === 'boss2') {
        var ph2 = boss2Phase(e);
        if (e.y < 120) e.y += e.speed * dt; else e.y = 120 + Math.sin(e.age * 0.016) * 12;
        e.x = W / 2 + Math.sin(e.age * 0.008) * 230;
        if (ph2 === 1) {
          e.fireTimer -= 1;
          if (e.fireTimer <= 0) {
            if (e.next === 1) { aimed(game, e, 3, 0.26, 230 * sp, 'aimed'); e.fireTimer = 55; e.next = 2; }
            else { ring(game, e, 16, 180 * sp, e.age * 0.01, 'ring', 5); e.fireTimer = 120; e.next = 1; }
          }
        } else if (ph2 === 2) {
          e.fireTimer -= 1;
          if (e.fireTimer <= 0) {
            if (e.next === 1) { ring(game, e, 12, 195 * sp, e.age * 0.015, 'ring', 5); e.fireTimer = 95; e.next = 2; }
            else if (e.next === 2) { aimed(game, e, 1, 0, 300 * sp, 'aimed'); e.fireTimer = 40; e.next = 3; }
            else { ring(game, e, 8, 185 * sp, -e.age * 0.02, 'ring', 5); e.fireTimer = 55; e.next = 1; }
          }
          e.customTimer -= 1;
          if (e.customTimer <= 0 && game.enemies.length < 12) {
            e.customTimer = 480;
            game.spawnEnemy('escort', W / 2 - 160, 70, { falling: true });
            game.spawnEnemy('escort', W / 2 + 160, 70, { falling: true });
          }
        } else {
          e.fireTimer -= 1;
          if (e.fireTimer <= 0) {
            e.spiralAngle = (e.spiralAngle || 0) + 0.16;
            for (var a = 0; a < 3; a++) {
              eb(game, e.x, e.y, e.spiralAngle + a * (2 * PI / 3), 205 * sp, 'spiral', 4.5);
              eb(game, e.x, e.y, -e.spiralAngle + a * (2 * PI / 3), 190 * sp, 'spiral', 4.5);
            }
            e.fireTimer = 9;
            e.next -= 1;
            if (e.next <= -150) { e.next = 0; ring(game, e, 12, 185 * sp, e.age * 0.01, 'ring', 5); aimed(game, e, 2, 0.2, 250 * sp, 'aimed'); e.next = -60; }
          }
          e.customTimer -= 1;
          if (e.customTimer <= 0 && addsAlive(game) < 2) {
            e.customTimer = 540;
            game.spawnEnemy('swarm', W / 2 - 120, 80, { falling: true });
            game.spawnEnemy('swarm', W / 2 + 120, 80, { falling: true });
          }
        }
      }
      /* 普通敌机飞出屏幕底部即算脱离战场，避免卡住波次推进 */
      if (!e.dead && e.y > H + 40 && e.type !== 'boss1' && e.type !== 'boss2') e.dead = true;
    }
    for (var j = list.length - 1; j >= 0; j--) if (list[j].dead) list.splice(j, 1);
  }

  function addsAlive(game) {
    var n = 0;
    for (var i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      if (!e.dead && (e.type === 'swarm' || e.type === 'escort')) n++;
    }
    return n;
  }

  /* 随附说明：敌方子弹飞出屏幕由 game.updateBullets 清理；e.dead 由伤害结算标记。 */

  /* ---------- 确定性自动演示输入（bot） ---------- */
  function botInput(game, frame) {
    var p = game.player, W = game.W, H = game.H, cfg = game.cfg, input = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false };
    /* 1) 选目标：Boss 优先，其次最靠前（y 最大）且横向可及者 */
    var tgt = null, best = -1e9;
    for (var i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      if (e.dead) continue;
      if (e.type === 'boss1' || e.type === 'boss2') { tgt = e; break; }
      if (e.y < p.y - 150) { var v = e.y - Math.abs(e.x - p.x) * 0.5; if (v > best) { best = v; tgt = e; } }
    }
    /* 2) 计算理想站位（让当前武器这一轮的一条弹道对准目标预测位置） */
    var alignX = p.x, hasAim = false;
    if (tgt) {
      var ws = SG.Entities.weaponSpec(cfg, p.weapon, p.weaponLevels[p.weapon] || 1);
      var speed = ws.type === 'pierce' ? cfg.weapons.pierce.speed : (ws.type === 'homing' ? cfg.weapons.homing.speed : 900);
      var t = Math.max(0, (p.y - 18 - tgt.y) / speed);
      var tx = tgt.x;
      if (tgt.type === 'swarm') { var swd = cfg.enemies.swarm; tx = tgt.baseX + Math.sin((tgt.age + t * 60) * (swd.freq || 0.045)) * (swd.amp || 60); }
      if (tgt.type === 'boss1') tx = W / 2 + Math.sin((tgt.age + t * 60) * 0.01) * 190;
      if (tgt.type === 'boss2') tx = W / 2 + Math.sin((tgt.age + t * 60) * 0.008) * 230;
      if (tgt.type === 'scout') tx = tgt.x + tgt.vx * t;
      if (tgt.type === 'escort') tx = tgt.baseX + Math.sin((tgt.age + t * 60) * 0.012 + tgt.phase) * 90;
      var volley = SG.Entities.buildVolley(cfg, p.weapon, p.weaponLevels[p.weapon] || 1, 0, 0);
      var bestErr = 1e9, ax = tx - 20;
      for (var vi = 0; vi < volley.length; vi++) {
        var vb = volley[vi];
        if (vb.vy >= 0) continue;
        var hx = vb.x + vb.vx * ((tgt.y - (p.y - 18)) / -vb.vy);
        var need = tx - hx, err = Math.abs(need - p.x);
        if (err < bestErr) { bestErr = err; ax = need; }
      }
      alignX = C.clamp(ax, 26, W - 26); hasAim = true;
    }
    /* 3) 威胁评估：只躲“将要穿过自己”的弹，用加权偏移而不是整段跳掉 */
    var dodge = 0, nearCount = 0, urgent = false;
    for (var k = 0; k < game.enemyBullets.length; k++) {
      var b = game.enemyBullets[k];
      var dx = b.x - p.x, dy = b.y - p.y;
      if (dx * dx + dy * dy < 110 * 110) nearCount++;
      if (dx * dx + dy * dy < 42 * 42) urgent = true;
      if (b.vy > 30) {
        var tt = (p.y - b.y) / b.vy;
        if (tt > -0.05 && tt < 0.8) {
          var fx = b.x + b.vx * tt;
          var gap = fx - p.x;
          if (Math.abs(gap) < 42 + b.r) {
            var wgt = (50 - Math.abs(gap)) * 16 / (Math.max(0.05, tt) + 0.18);
            dodge += (gap >= 0 ? -1 : 1) * wgt;
            if (Math.abs(gap) < 16 + b.r && tt < 0.3) urgent = true;
          }
        }
      }
    }
    var desiredX = hasAim ? alignX : W / 2;
    dodge = C.clamp(dodge, -210, 210);
    desiredX = C.clamp(desiredX + dodge, 26, W - 26);
    for (k = 0; k < game.enemies.length; k++) {
      var en = game.enemies[k];
      if (en.dead || en.type === 'boss1' || en.type === 'boss2') continue;
      var ex = en.x - p.x, ey = en.y - p.y, lim = en.r + 46;
      if (Math.abs(ex) < lim && ey > -200 && ey < 110) desiredX = C.clamp(p.x + (ex >= 0 ? -1 : 1) * 170 + (alignX - p.x) * 0.35, 26, W - 26);
    }
    if (game.tick < 40) desiredX = W / 2;
    if (desiredX < p.x - 6) input.left = true; else if (desiredX > p.x + 6) input.right = true;
    if (p.y < 590) input.down = true; else if (p.y > 664) input.up = true;
    if (urgent && p.dashCharges > 0 && p.dashFrames === 0 && Math.abs(dodge) > 110) { input.dash = true; input.left = dodge < 0; input.right = dodge > 0; }
    if (tgt && tgt.y < p.y - 30) input.fire = true;
    if (nearCount >= 9 && p.bombs > 0 && frame % 30 === 0) input.bomb = true;
    return input;
  }
  function botChooseUpgrade(offers) {
    var pref = ['homing', 'spread', 'pierce'], i, pi;
    for (pi = 0; pi < pref.length; pi++) {
      for (i = 0; i < offers.length; i++) {
        if (offers[i].kind === 'weapon' && offers[i].type === pref[pi]) return i;
      }
    }
    for (i = 0; i < offers.length; i++) {
      if (offers[i].kind === 'life' || offers[i].kind === 'bomb') return i;
    }
    return 0;
  }

  SG.AI = { updateEnemies: updateEnemies, boss1Phase: boss1Phase, boss2Phase: boss2Phase, bossPhase: bossPhase,
    botInput: botInput, botChooseUpgrade: botChooseUpgrade };
})(typeof globalThis !== 'undefined' ? globalThis : window);
