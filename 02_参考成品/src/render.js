/* 星港残响 · 轨道突围 — render.js：Canvas 2D 渲染（纯绘制、配色/无障碍由 opts 控制）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  var C = SG.core, PI = Math.PI;

  var PAL = {
    normal: { bg0: '#040915', bg1: '#0d1c3c', bg2: '#1b2a5e', star: '#cfe4ff', nebA: 'rgba(90,60,180,0.22)', nebB: 'rgba(20,120,150,0.18)',
      player: '#e8f4ff', playerAccent: '#49c5ff', playerGlow: '#5ad0ff', flame: '#ffb347', core: '#ffd166',
      scout: '#ff7b6b', swarm: '#c78bff', gunboat: '#ff9f43', kamikaze: '#ffe066', escort: '#6fa8ff', boss1: '#d94a4a', boss2: '#e0b84a',
      shield: '#7fd6ff', enemyBullet: '#ff8a7a', pBullet: '#7fe0ff', homing: '#ffc07a', pierce: '#ffe08a',
      dropPower: '#5ad0ff', dropHeal: '#7ff0b0', dropBomb: '#ffd166', text: '#eaf2ff', bossCore: '#ff5fb0'
    },
    cb: { bg0: '#040915', bg1: '#0d1c3c', bg2: '#1b2a5e', star: '#ffffff', nebA: 'rgba(0,114,178,0.20)', nebB: 'rgba(0,158,115,0.16)',
      player: '#ffffff', playerAccent: '#56B4E9', playerGlow: '#56B4E9', flame: '#F0E442', core: '#E69F00',
      scout: '#D55E00', swarm: '#CC79A7', gunboat: '#E69F00', kamikaze: '#F0E442', escort: '#56B4E9', boss1: '#D55E00', boss2: '#E69F00',
      shield: '#56B4E9', enemyBullet: '#D55E00', pBullet: '#56B4E9', homing: '#E69F00', pierce: '#F0E442',
      dropPower: '#56B4E9', dropHeal: '#009E73', dropBomb: '#F0E442', text: '#ffffff', bossCore: '#CC79A7'
    }
  };

  function starList() {
    var r = C.mulberry32(10175), out = [];
    for (var i = 0; i < 140; i++) out.push({ x: r() * 1280, y: r() * 720, z: 0.25 + r() * 0.75, s: 0.5 + r() * 1.6, tw: r() * 6.28 });
    return out;
  }
  var STARS = starList();

  function poly(ctx, cx, cy, r, n, rot) {
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var a = rot + i * 2 * PI / n;
      var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.closePath(); }
  function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }

  function drawBackground(ctx, W, H, g, o) {
    var p = o.pal;
    var grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, p.bg0); grd.addColorStop(0.55, p.bg1); grd.addColorStop(1, p.bg2);
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    var neb1 = ctx.createRadialGradient(200, 140, 10, 200, 140, 520);
    neb1.addColorStop(0, p.nebA); neb1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb1; ctx.fillRect(0, 0, W, H);
    var neb2 = ctx.createRadialGradient(1050, 520, 10, 1050, 520, 480);
    neb2.addColorStop(0, p.nebB); neb2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb2; ctx.fillRect(0, 0, W, H);
    var t = o.tick || 0;
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      var y = (s.y + t * (0.15 + s.z * 0.85)) % (H + 20) - 10;
      var x = (s.x - (o.scrollX || 0) * (0.15 + s.z * 0.5)) % W; if (x < 0) x += W;
      var a = 0.28 + 0.5 * s.z + (o.reducedFlash ? 0 : 0.18 * Math.sin(t * 0.05 + s.tw));
      ctx.globalAlpha = Math.max(0.15, Math.min(0.95, a));
      ctx.fillStyle = p.star; circle(ctx, x, y, s.s); ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* 星港轨道弧线 */
    ctx.strokeStyle = o.highContrast ? 'rgba(255,255,255,0.35)' : 'rgba(90,160,255,0.22)';
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W / 2, H + 620, 760, PI * 1.12, PI * 1.88); ctx.stroke();
  }

  function drawPlayer(ctx, g, o) {
    var pl = g.player, p = o.pal;
    if (!pl) return;
    ctx.save(); ctx.translate(pl.x, pl.y);
    if (pl.invuln > 0 && !o.reducedFlash && (pl.invuln % 8 < 4)) ctx.globalAlpha = 0.45;
    var tilt = ((g.input.right ? 1 : 0) - (g.input.left ? 1 : 0)) * 0.18;
    ctx.rotate(tilt);
    /* 引擎尾焰 */
    var flame = 14 + 6 * Math.sin((g.tick || 0) * 0.5);
    var fg = ctx.createLinearGradient(0, 12, 0, 12 + flame + 14);
    fg.addColorStop(0, p.flame); fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-7, 12); ctx.lineTo(7, 12); ctx.lineTo(0, 14 + flame + 8); ctx.closePath(); ctx.fill();
    /* 机翼 */
    ctx.fillStyle = p.playerAccent;
    ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(-24, 12); ctx.lineTo(-20, 18); ctx.lineTo(-6, 13); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(24, 12); ctx.lineTo(20, 18); ctx.lineTo(6, 13); ctx.closePath(); ctx.fill();
    /* 机身 */
    ctx.shadowColor = p.playerGlow; ctx.shadowBlur = 12;
    ctx.fillStyle = p.player;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(10, -4); ctx.lineTo(9, 14); ctx.lineTo(-9, 14); ctx.lineTo(-10, -4); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = p.bg1; ctx.beginPath(); ctx.ellipse(0, -6, 4.2, 8, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = p.core; circle(ctx, 0, -6, 2.6); ctx.fill();
    ctx.strokeStyle = o.highContrast ? '#ffffff' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = o.highContrast ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(10, -4); ctx.lineTo(9, 14); ctx.lineTo(-9, 14); ctx.lineTo(-10, -4); ctx.closePath(); ctx.stroke();
    ctx.restore();
    /* 冲刺充能环 */
    if (o.showRings) {
      for (var i = 0; i < pl.dashMax; i++) {
        var filled = i < pl.dashCharges;
        ctx.strokeStyle = filled ? p.playerAccent : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
        circle(ctx, pl.x - 18 + i * 18, pl.y + 32, 5); ctx.stroke();
      }
    }
  }

  function drawEnemy(ctx, e, g, o) {
    var p = o.pal, col = p[e.type] || p.scout, t = g.tick;
    ctx.save(); ctx.translate(e.x, e.y);
    var flash = e.hitFlash > 0 && !o.reducedFlash;
    if (e.type === 'scout') {
      ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fillStyle = flash ? '#fff' : col;
      ctx.beginPath(); ctx.moveTo(0, e.r); ctx.lineTo(-e.r, -e.r * 0.75); ctx.lineTo(0, -e.r * 0.35); ctx.lineTo(e.r, -e.r * 0.75); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = o.highContrast ? '#000' : '#2a0d0d'; circle(ctx, 0, 0, 3); ctx.fill();
    } else if (e.type === 'swarm') {
      ctx.shadowColor = col; ctx.shadowBlur = 8; ctx.fillStyle = flash ? '#fff' : col;
      diamond(ctx, 0, 0, e.r); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; diamond(ctx, 0, 0, e.r * 0.45); ctx.fill();
    } else if (e.type === 'gunboat') {
      ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.fillStyle = flash ? '#fff' : col;
      poly(ctx, 0, 0, e.r, 6, PI / 6); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#2b1408'; poly(ctx, 0, 0, e.r * 0.55, 6, PI / 6); ctx.fill();
      ctx.fillStyle = col; ctx.fillRect(-e.r * 0.75, e.r * 0.45, 6, 14); ctx.fillRect(e.r * 0.75 - 6, e.r * 0.45, 6, 14);
      ctx.fillStyle = p.bossCore; circle(ctx, 0, 0, 4); ctx.fill();
    } else if (e.type === 'kamikaze') {
      var pulse = 1 + 0.08 * Math.sin(e.age * 0.35);
      ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.fillStyle = flash ? '#fff' : col;
      poly(ctx, 0, 0, e.r * pulse, 8, e.age * 0.05); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#b3261e'; circle(ctx, 0, 0, e.r * 0.45); ctx.fill();
    } else if (e.type === 'escort') {
      ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fillStyle = flash ? '#fff' : col;
      poly(ctx, 0, 0, e.r, 4, PI / 4); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#152238'; poly(ctx, 0, 0, e.r * 0.6, 4, PI / 4); ctx.fill();
      for (var i = 0; i < e.dots.length; i++) {
        var d = e.dots[i];
        var px = Math.cos(d.angle) * (e.r + 30) - e.x, py = Math.sin(d.angle) * (e.r + 30) - e.y;
        ctx.strokeStyle = d.alive ? 'rgba(127,214,255,0.5)' : 'rgba(120,140,170,0.25)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(px, py); ctx.stroke();
        if (d.alive) { ctx.fillStyle = p.shield; ctx.shadowColor = p.shield; ctx.shadowBlur = 8; circle(ctx, px, py, 9); ctx.fill(); ctx.shadowBlur = 0; }
      }
    } else if (e.type === 'boss1') {
      var ph = SG.AI.boss1Phase(e);
      ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.fillStyle = flash ? '#fff' : col;
      poly(ctx, 0, 0, e.r, 8, PI / 8 + Math.sin(e.age * 0.02) * 0.1); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#2a1010'; poly(ctx, 0, 0, e.r * 0.68, 8, PI / 8); ctx.fill();
      ctx.strokeStyle = p.core; ctx.lineWidth = 3; circle(ctx, 0, 0, e.r * 0.78); ctx.stroke();
      for (var h = 0; h < 3; h++) {
        var ang = -PI / 2 + (h - 1) * 0.55;
        var hx = Math.cos(ang) * e.r * 0.62, hy = Math.sin(ang) * e.r * 0.62;
        ctx.fillStyle = p.core; circle(ctx, hx, hy, 10); ctx.fill();
        ctx.fillStyle = '#3a0c0c'; circle(ctx, hx, hy, 4); ctx.fill();
      }
      ctx.fillStyle = ph === 2 ? p.bossCore : p.core;
      circle(ctx, 0, e.r * 0.22, e.coreR * (ph === 2 ? 1.15 : 0.9)); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = ph === 2 ? 2 : 1; circle(ctx, 0, e.r * 0.22, e.coreR); ctx.stroke();
    } else if (e.type === 'boss2') {
      var ph2 = SG.AI.boss2Phase(e);
      ctx.strokeStyle = p.core; ctx.lineWidth = 6; circle(ctx, 0, 0, e.r); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 3; poly(ctx, 0, 0, e.r * 0.82, 6, e.age * 0.01); ctx.stroke();
      ctx.fillStyle = '#101a2e'; circle(ctx, 0, 0, e.r * 0.66); ctx.fill();
      var pulse2 = 0.85 + 0.15 * Math.sin(e.age * 0.08);
      ctx.fillStyle = ph2 >= 2 ? p.bossCore : '#3b5b7a';
      ctx.shadowColor = p.bossCore; ctx.shadowBlur = ph2 >= 2 ? 22 : 0;
      circle(ctx, 0, e.r * 0.22, e.coreR * pulse2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = ph2 >= 2 ? '#fff' : 'rgba(255,255,255,0.4)'; ctx.lineWidth = ph2 >= 2 ? 2.5 : 1;
      circle(ctx, 0, e.r * 0.22, e.coreR + 4); ctx.stroke();
      for (var s = 0; s < 4; s++) {
        var a2 = s * PI / 2 + 0.4 + e.age * 0.01;
        ctx.fillStyle = col; circle(ctx, Math.cos(a2) * e.r * 0.55, Math.sin(a2) * e.r * 0.55, 8); ctx.fill();
      }
    }
    /* 小血条（非 Boss） */
    if (!SG.Entities.isBossType(e.type) && e.hpMax > 1 && e.hp < e.hpMax) {
      var w = e.r * 2, ratio = Math.max(0, e.hp / e.hpMax);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-w / 2, -e.r - 10, w, 4);
      ctx.fillStyle = p.enemyBullet; ctx.fillRect(-w / 2, -e.r - 10, w * ratio, 4);
    }
    ctx.restore();
  }

  function drawDrops(ctx, g, o) {
    var p = o.pal;
    for (var i = 0; i < g.drops.length; i++) {
      var d = g.drops[i], col = d.kind === 'power' ? p.dropPower : (d.kind === 'heal' ? p.dropHeal : p.dropBomb);
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.age * 0.03);
      ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.fillStyle = col;
      if (d.kind === 'power') { diamond(ctx, 0, 0, 11); ctx.fill(); }
      else if (d.kind === 'heal') { ctx.fillRect(-4, -11, 8, 22); ctx.fillRect(-11, -4, 22, 8); }
      else { circle(ctx, 0, 0, 10); ctx.fill(); }
      ctx.shadowBlur = 0; ctx.fillStyle = '#04101f'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.kind === 'power' ? 'P' : (d.kind === 'heal' ? 'H' : 'B'), 0, 0.5);
      ctx.restore();
    }
  }

  function drawBullets(ctx, g, o) {
    var p = o.pal, i, b;
    for (i = 0; i < g.playerBullets.length; i++) {
      b = g.playerBullets[i];
      ctx.save();
      if (b.kind === 'spread') {
        ctx.fillStyle = p.pBullet; ctx.shadowColor = p.pBullet; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(b.x, b.y - 13); ctx.lineTo(b.x + 3.5, b.y + 5); ctx.lineTo(b.x, b.y + 9); ctx.lineTo(b.x - 3.5, b.y + 5); ctx.closePath(); ctx.fill();
      } else if (b.kind === 'homing') {
        ctx.fillStyle = p.homing; ctx.shadowColor = p.homing; ctx.shadowBlur = 9;
        ctx.beginPath(); ctx.arc(b.x, b.y, 4.5, 0, PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, b.y, 7.5, 0, PI * 2); ctx.stroke();
      } else {
        ctx.strokeStyle = p.pierce; ctx.shadowColor = p.pierce; ctx.shadowBlur = 12; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(b.x, b.y + 18); ctx.lineTo(b.x, b.y - 22); ctx.stroke();
      }
      ctx.restore();
    }
    for (i = 0; i < g.enemyBullets.length; i++) {
      b = g.enemyBullets[i];
      var col = b.kind === 'spiral' ? p.shield : (b.kind === 'ring' ? p.swarm : p.enemyBullet);
      ctx.save(); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8;
      circle(ctx, b.x, b.y, b.r); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.85)'; circle(ctx, b.x, b.y, b.r * 0.42); ctx.fill();
      ctx.restore();
    }
  }

  function drawEffects(ctx, g, o) {
    var i;
    for (i = 0; i < g.particles.length; i++) {
      var pa = g.particles[i];
      ctx.globalAlpha = Math.max(0, pa.life / pa.maxLife);
      ctx.fillStyle = pa.color; ctx.fillRect(pa.x - pa.size / 2, pa.y - pa.size / 2, pa.size, pa.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < g.floaters.length; i++) {
      var fl = g.floaters[i];
      ctx.globalAlpha = Math.min(1, fl.life / 18);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
    if (g.banner) {
      var a = Math.min(1, g.banner.frames / 25);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(4,10,24,0.62)'; ctx.fillRect(0, 150, g.W, 54);
      ctx.fillStyle = g.banner.boss ? '#ffb347' : o.pal.text;
      ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(g.banner.text, g.W / 2, 177);
      ctx.globalAlpha = 1;
    }
    if (g.flashTimer > 0 && !o.reducedFlash) {
      ctx.fillStyle = 'rgba(255,120,100,' + (0.16 * g.flashTimer / 8) + ')'; ctx.fillRect(0, 0, g.W, g.H);
    }
  }

  function draw(game, ctx, opts) {
    opts = opts || {};
    var W = game.W, H = game.H;
    var o = {
      pal: opts.colorblind ? PAL.cb : PAL.normal,
      highContrast: !!opts.highContrast, reducedFlash: !!opts.reducedFlash,
      tick: (game.tick || 0), scrollX: (game.player ? game.player.x : 0) * 0.4, showRings: game.phase === 'playing'
    };
    ctx.save();
    if (game.shake > 0.4 && !o.reducedFlash) {
      var sx = Math.sin(game.tick * 12.9898) * game.shake * 0.5, sy = Math.cos(game.tick * 7.233) * game.shake * 0.5;
      ctx.translate(sx, sy);
    }
    drawBackground(ctx, W, H, game, o);
    if (game.phase !== 'title') {
      drawDrops(ctx, game, o);
      for (var i = 0; i < game.enemies.length; i++) if (!game.enemies[i].dead) drawEnemy(ctx, game.enemies[i], game, o);
      drawBullets(ctx, game, o);
      drawPlayer(ctx, game, o);
      drawEffects(ctx, game, o);
    } else {
      /* 标题画面：静止星空 + 远处舰影剪影 */
      ctx.save(); ctx.globalAlpha = 0.5;
      ctx.fillStyle = o.pal.playerAccent;
      ctx.beginPath(); ctx.moveTo(640, 560); ctx.lineTo(680, 610); ctx.lineTo(660, 620); ctx.lineTo(640, 612); ctx.lineTo(620, 620); ctx.lineTo(600, 610); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /* 导出用战斗成绩卡（1200×675），不依赖 DOM。 */
  function drawCard(result, records, meta, ctx) {
    var W = 1200, H = 675, p = PAL.normal;
    var g0 = ctx.createLinearGradient(0, 0, 0, H);
    g0.addColorStop(0, '#050b1a'); g0.addColorStop(1, '#132449');
    ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
    var neb = ctx.createRadialGradient(980, 90, 10, 980, 90, 420);
    neb.addColorStop(0, 'rgba(90,60,180,0.35)'); neb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(127,214,255,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.fillStyle = p.playerAccent; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('星港残响 · 轨道突围  /  MISSION REPORT', 64, 84);
    ctx.fillStyle = p.text; ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(result.victory ? '轨道突围成功' : '任务失败 · 残舰返航', 64, 160);
    ctx.font = '24px system-ui, sans-serif'; ctx.fillStyle = 'rgba(234,242,255,0.8)';
    ctx.fillText('难度 ' + result.difficultyLabel + ' · 种子 ' + result.seed + ' · 到达第 ' + result.waveReached + ' / ' + meta.wavesTotal + ' 波', 64, 204);
    /* 评级环 */
    ctx.save(); ctx.translate(160, 340);
    ctx.strokeStyle = p.core; ctx.lineWidth = 6; circle(ctx, 0, 0, 92); ctx.stroke();
    ctx.fillStyle = p.core; ctx.font = 'bold 116px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(result.rank, 0, 6); ctx.restore();
    /* 数据格 */
    var cells = [
      ['得分', String(result.score)], ['击杀', String(result.kills)], ['命中率', (result.accuracy * 100).toFixed(1) + '%'],
      ['最大连击', 'x' + result.maxCombo], ['用时', C.formatTime(Math.round(result.seconds * 60), 60)], ['到达波次', result.waveReached + ' / ' + meta.wavesTotal]
    ];
    var x0 = 320, y0 = 258, cw = 264, ch = 92;
    for (var i = 0; i < cells.length; i++) {
      var cx = x0 + (i % 3) * (cw + 16), cy = y0 + Math.floor(i / 3) * (ch + 18);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = 'rgba(127,214,255,0.22)'; ctx.lineWidth = 1.5; ctx.strokeRect(cx, cy, cw, ch);
      ctx.fillStyle = 'rgba(200,220,255,0.7)'; ctx.font = '18px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(cells[i][0], cx + 18, cy + 32);
      ctx.fillStyle = p.text; ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillText(cells[i][1], cx + 18, cy + 74);
    }
    /* 最近战局 */
    ctx.fillStyle = 'rgba(200,220,255,0.8)'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('最近战局（最多 ' + meta.historyMax + ' 条）', 64, 506);
    ctx.font = '18px system-ui, sans-serif';
    var recs = (records || []).slice(-3);
    for (var r = 0; r < recs.length; r++) {
      var rr = recs[r], ry = 542 + r * 34;
      ctx.fillStyle = 'rgba(234,242,255,' + (r === recs.length - 1 ? '1' : '0.72') + ')';
      ctx.fillText(rr.time + '   ' + rr.difficulty + '   ' + rr.result + '   得分 ' + rr.score + '   评级 ' + rr.rank, 64, ry);
    }
    ctx.fillStyle = 'rgba(200,220,255,0.55)'; ctx.font = '16px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('纯代码生成 · 固定时间步 60Hz · 数据与素材均为原创设计', W - 56, H - 46);
    ctx.textAlign = 'left';
    ctx.fillText('星港残响 · ' + meta.version, 56, H - 46);
  }

  SG.Render = { draw: draw, drawCard: drawCard, PAL: PAL, STARS: STARS, drawBackground: drawBackground };
})(typeof globalThis !== 'undefined' ? globalThis : window);
