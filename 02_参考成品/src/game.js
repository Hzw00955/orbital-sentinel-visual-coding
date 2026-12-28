/* 星港残响 · 轨道突围 — game.js：确定性 60Hz 固定步长游戏引擎（无 DOM、无 Math.random、无 Date）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  var C = SG.core, E = SG.Entities, Wv = SG.Waves, AI = SG.AI;

  function Game(cfg) {
    this.cfg = cfg;
    this.W = cfg.canvas.w;
    this.H = cfg.canvas.h;
    this.FPS = cfg.fps;
    this.nextId = 1;
    this.phase = 'title';
    this.tick = 0;
    this.difficulty = 'standard';
    this.diff = cfg.difficulties.standard;
    this.seed = 0;
    this.rng = C.mulberry32(1);
    this.rngCalls = 0;
    this.input = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false };
    this.prevInput = { dash: false, bomb: false };
    this.inputLog = [];
    this.picks = [];
    this.player = null;
    this.playerBullets = []; this.enemyBullets = []; this.enemies = [];
    this.drops = []; this.particles = []; this.floaters = [];
    this.stats = null;
    this.waveIndex = 0; this.waveQueue = []; this.spawnIdx = 0; this.waveFrame = 0;
    this.waveTitle = ''; this.waveMaxFrames = 0; this.spawnDone = false;
    this.pendingUpgrade = null;
    this.result = null;
    this.shake = 0; this.flashTimer = 0; this.banner = null;
    this.elapsedFrames = 0;
    this.perf = { frames: 0, totalMs: 0, maxMs: 0 }; this._lastFrameStart = 0;
    this._resetPlayer();
  }

  Game.prototype._resetPlayer = function () {
    var pl = this.cfg.player;
    var sw = this.cfg.startWeapon || { type: 'spread', level: 1 };
    var levels = { spread: 0, homing: 0, pierce: 0 };
    levels[sw.type] = sw.level || 1;
    this.player = {
      x: 640, y: 620, vx: 0, vy: 0, lives: pl.lives, weapon: sw.type || 'spread',
      weaponLevels: levels, bombs: pl.bombCharges || 1,
      dashMax: pl.dashCharges, dashCharges: pl.dashCharges, dashRecharge: 0,
      dashFrames: 0, dashDirX: 0, dashDirY: 0, invuln: 0, fireCooldown: 0, hitFlash: 0, r: 10
    };
  };

  Game.prototype._resetLists = function () {
    this.playerBullets = []; this.enemyBullets = []; this.enemies = [];
    this.drops = []; this.particles = []; this.floaters = [];
  };

  Game.prototype.startRun = function (opts) {
    opts = opts || {};
    this.difficulty = this.cfg.difficulties[opts.difficulty] ? opts.difficulty : 'standard';
    this.diff = this.cfg.difficulties[this.difficulty];
    this.seed = C.normalizeSeed(opts.seed, this.cfg.meta.defaultSeed);
    var self = this;
    var base = C.mulberry32(this.seed);
    this.rngCalls = 0;
    this.rng = function () { self.rngCalls++; return base(); };
    this.nextId = 1; this.tick = 0; this.elapsedFrames = 0;
    this.stats = { score: 0, kills: 0, shots: 0, hits: 0, combo: 0, maxCombo: 0, lastKillTick: -1 };
    this._resetPlayer(); this._resetLists();
    this.inputLog = []; this.picks = [];
    this.result = null; this.pendingUpgrade = null;
    this.shake = 0; this.flashTimer = 0; this.banner = null;
    this.prevInput = { dash: false, bomb: false };
    this.input = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false };
    this.waveIndex = 0;
    this._startWave(0);
    this.phase = 'playing';
    this._lastFrameStart = 0;
  };

  Game.prototype._startWave = function (idx) {
    var w = this.cfg.waves[idx];
    this.waveIndex = idx; this.waveTitle = w.title; this.waveMaxFrames = w.maxFrames;
    this.waveQueue = Wv.buildQueue(w);
    this.spawnIdx = 0; this.waveFrame = 0; this.spawnDone = false;
    this.banner = { text: '第 ' + (idx + 1) + ' / ' + this.cfg.waves.length + ' 波 · ' + w.title, frames: 120, boss: Wv.isBossWave(w) };
    this._spawnTimerLog = [];
  };

  Game.prototype.spawnEnemy = function (type, x, y, opts) {
    opts = opts || {};
    var def = this.cfg.enemies[type];
    if (!def) return null;
    var hp = Math.max(1, Math.round(def.hp * this.diff.enemyHp));
    var e = {
      id: this.nextId++, type: type, x: x, y: (typeof y === 'number' ? y : -def.r - 14),
      baseX: x, r: def.r, hp: hp, hpMax: hp, score: def.score || 0,
      speed: def.speed || 0, vx: def.vx || (this.rng() * 2 - 1) * 60,
      age: 0, phase: this.rng() * Math.PI * 2,
      fireTimer: def.fireFrames ? Math.floor(this.rng() * def.fireFrames * 0.5) + Math.floor(def.fireFrames * 0.35) : 1,
      fireFrames: def.fireFrames || 60, customTimer: type === 'boss1' ? 300 : 360,
      next: 1, shots: 0, dead: false, falling: !!opts.falling,
      dropChance: def.drop || 0, homingSpeed: def.homing || 110,
      blastRadius: def.blastRadius || 0, coreR: def.coreR || 20,
      dots: []
    };
    if (type === 'escort') {
      var nd = def.dots || 2;
      for (var i = 0; i < nd; i++) e.dots.push({ angle: i * Math.PI, alive: true });
    }
    if (type === 'boss1' || type === 'boss2') {
      e.spiralAngle = 0;
    }
    this.enemies.push(e);
    return e;
  };

  Game.prototype._spawnDrop = function (x, y, kind) {
    if (this.drops.length >= this.cfg.limits.drops) return;
    this.drops.push({ id: this.nextId++, x: x, y: y, kind: kind || this._rollDropKind(), vy: 75, age: 0 });
  };
  Game.prototype._rollDropKind = function () {
    var w = (this.cfg.drops && this.cfg.drops.kinds) || { power: 0.5, heal: 0.25, bomb: 0.25 };
    var r = this.rng(), acc = 0, kinds = ['power', 'heal', 'bomb'];
    for (var i = 0; i < kinds.length; i++) { acc += (w[kinds[i]] || 0); if (r < acc) return kinds[i]; }
    return 'bomb';
  };
  Game.prototype._burst = function (x, y, n, color, spd) {
    for (var i = 0; i < n; i++) {
      if (this.particles.length >= this.cfg.limits.particles) return;
      var a = this.rng() * Math.PI * 2, s = (spd || 140) * (0.3 + this.rng());
      this.particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 18 + Math.floor(this.rng() * 16), maxLife: 34, color: color, size: 1.5 + this.rng() * 2.5 });
    }
  };
  Game.prototype._floater = function (x, y, text, color) {
    if (this.floaters.length > 24) this.floaters.shift();
    this.floaters.push({ x: x, y: y, text: text, color: color || '#f6d27a', life: 50, maxLife: 50 });
  };

  Game.prototype.stepPlaying = function () {
    var dt = 1, cfg = this.cfg, pl = this.player, st = this.stats, p = this.input, pv = this.prevInput;
    this.tick++; this.elapsedFrames++; this.waveFrame++;
    this.inputLog.push(SG.Replay.maskFromInput(p));

    /* --- 玩家移动与冲刺 --- */
    var sp = cfg.player.speed / this.FPS;
    var dx = (p.right ? 1 : 0) - (p.left ? 1 : 0), dy = (p.down ? 1 : 0) - (p.up ? 1 : 0);
    if (this.waveFrame === 1) { /* 每波开始不清位置，保持连续 */ }
    pl.x = C.clamp(pl.x + dx * sp, 24, this.W - 24);
    pl.y = C.clamp(pl.y + dy * sp, 360, 690);
    if (pl.dashFrames > 0) {
      var dstep = (cfg.player.dashSpeed || 920) / this.FPS;
      pl.x = C.clamp(pl.x + pl.dashDirX * dstep, 24, this.W - 24);
      pl.y = C.clamp(pl.y + pl.dashDirY * dstep, 360, 690);
      if (pl.dashFrames === 1) { pl.dashFrames = 0; pl.invuln = Math.max(pl.invuln, 2); }
      pl.dashFrames--;
    }
    if (p.dash && !pv.dash && pl.dashCharges > 0 && pl.dashFrames === 0) {
      var ddx = dx, ddy = dy;
      if (!ddx && !ddy) { ddx = 0; ddy = -1; }
      var len = Math.hypot(ddx, ddy) || 1;
      pl.dashDirX = ddx / len; pl.dashDirY = ddy / len;
      pl.dashCharges--; pl.dashFrames = cfg.player.dashFrames || 10;
      pl.invuln = Math.max(pl.invuln, cfg.player.dashInvulnFrames || 15);
      this._burst(pl.x, pl.y, 8, '#7fd6ff', 120);
    }
    if (pl.dashCharges < pl.dashMax && pl.dashFrames === 0) {
      pl.dashRecharge++; if (pl.dashRecharge >= (cfg.player.dashCooldownFrames || 120)) { pl.dashCharges++; pl.dashRecharge = 0; }
    } else if (pl.dashCharges >= pl.dashMax) pl.dashRecharge = 0;
    if (pl.invuln > 0) pl.invuln--;
    if (pl.hitFlash > 0) pl.hitFlash--;

    /* --- 开火 --- */
    if (pl.fireCooldown > 0) pl.fireCooldown--;
    if (p.fire && pl.fireCooldown <= 0) {
      var ws = E.weaponSpec(cfg, pl.weapon, pl.weaponLevels[pl.weapon] || 1);
      var volley = E.buildVolley(cfg, pl.weapon, ws.level, pl.x, pl.y);
      for (var vi = 0; vi < volley.length; vi++) {
        if (this.playerBullets.length >= cfg.limits.playerBullets) break;
        var vb = volley[vi]; vb.dead = false; vb.hitIds = []; vb.life = 0;
        this.playerBullets.push(vb);
      }
      st.shots += volley.length;
      pl.fireCooldown = Math.max(1, ws.interval - 1);
    }

    /* --- 炸弹 --- */
    if (p.bomb && !pv.bomb && pl.bombs > 0) {
      pl.bombs--;
      for (var bi = 0; bi < this.enemyBullets.length; bi++) this._burst(this.enemyBullets[bi].x, this.enemyBullets[bi].y, 1, '#ffd166', 40);
      this.enemyBullets.length = 0;
      for (var ei = 0; ei < this.enemies.length; ei++) { var be = this.enemies[ei]; if (!be.dead) this.damageEnemy(be, 20, true); }
      this.shake = 12; this.flashTimer = 8;
      this._floater(pl.x, pl.y - 40, '清屏爆破!', '#ffd166');
    }
    pv.dash = p.dash; pv.bomb = p.bomb;

    /* --- 玩家子弹 --- */
    var pbs = this.playerBullets;
    for (var i = 0; i < pbs.length; i++) {
      var b = pbs[i];
      if (b.dead) continue;
      b.life++;
      if (b.homing) {
        var best = null, bd = 420 * 420;
        for (var hi = 0; hi < this.enemies.length; hi++) {
          var he = this.enemies[hi]; if (he.dead) continue;
          var hd = (he.x - b.x) * (he.x - b.x) + (he.y - b.y) * (he.y - b.y);
          if (hd < bd) { bd = hd; best = he; }
        }
        if (best) {
          var cur = Math.atan2(b.vy, b.vx), des = Math.atan2(best.y - b.y, best.x - b.x);
          var da = des - cur;
          while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          var turn = C.clamp(da, -b.homing, b.homing);
          var na = cur + turn, spd = Math.hypot(b.vx, b.vy) || cfg.weapons.homing.speed;
          b.vx = Math.cos(na) * spd; b.vy = Math.sin(na) * spd;
        }
      }
      b.x += b.vx / this.FPS; b.y += b.vy / this.FPS;
      if (b.y < -30 || b.x < -30 || b.x > this.W + 30 || b.life > 240) { b.dead = true; continue; }
      for (var ej = 0; ej < this.enemies.length; ej++) {
        var e = this.enemies[ej];
        if (e.dead) continue;
        if (b.hitIds.indexOf(e.id) >= 0) continue;
        if (e.type === 'escort') {
          var blocked = false;
          for (var di = 0; di < e.dots.length; di++) {
            var d = e.dots[di]; if (!d.alive) continue;
            var px = e.x + Math.cos(d.angle) * (e.r + 30), py = e.y + Math.sin(d.angle) * (e.r + 30);
            if (C.circleHit(b.x, b.y, b.r, px, py, 10)) { d.alive = false; blocked = true; this._burst(px, py, 6, '#9be7ff', 120); break; }
          }
          if (blocked) { b.dead = true; break; }
        }
        if (C.circleHit(b.x, b.y, b.r, e.x, e.y, e.r)) {
          var weakY = e.y + e.r * 0.22, weakX = e.x;
          var weak = (e.type === 'boss1' && AI.boss1Phase(e) === 2) || (e.type === 'boss2' && AI.boss2Phase(e) >= 2);
          var mult = (weak && C.circleHit(b.x, b.y, b.r, weakX, weakY, e.coreR + 4)) ? 1.5 : 1;
          st.hits++;
          this.damageEnemy(e, b.dmg * mult, false);
          this._burst(b.x, b.y, 3, weak && mult > 1 ? '#ffb347' : '#7fd6ff', 90);
          b.hitIds.push(e.id);
          if (b.pierce > 0) { b.pierce--; } else { b.dead = true; }
          break;
        }
      }
    }
    this.playerBullets = pbs.filter(function (x) { return !x.dead; });

    /* --- 敌机 AI 与碰撞 --- */
    AI.updateEnemies(this);
    for (var k = 0; k < this.enemies.length; k++) {
      var en = this.enemies[k];
      if (!en.dead && en.falling) en.y += en.speed * 1.6 / this.FPS;
    }
    for (var m = 0; m < this.enemies.length; m++) {
      var ce = this.enemies[m];
      if (ce.dead) continue;
      if (!pl.invuln && pl.dashFrames === 0 && C.circleHit(pl.x, pl.y, pl.r, ce.x, ce.y, ce.r * 0.85)) {
        if (ce.type === 'kamikaze') { this.explodeKamikaze(ce); continue; }
        this.hurtPlayer(1);
        this.damageEnemy(ce, 4, false);
      }
    }
    this.enemies = this.enemies.filter(function (x) { return !x.dead; });

    /* --- 敌弹 --- */
    var ebs = this.enemyBullets;
    for (var q = 0; q < ebs.length; q++) {
      var eb = ebs[q];
      eb.x += eb.vx / this.FPS; eb.y += eb.vy / this.FPS; eb.life++;
      if (eb.x < -40 || eb.x > this.W + 40 || eb.y < -60 || eb.y > this.H + 50 || eb.life > 600) { eb.dead = true; continue; }
      if (!pl.invuln && pl.dashFrames === 0 && C.circleHit(pl.x, pl.y, pl.r * 0.8, eb.x, eb.y, eb.r)) {
        eb.dead = true; this.hurtPlayer(1);
      }
    }
    this.enemyBullets = ebs.filter(function (x) { return !x.dead; });

    /* --- 补给 --- */
    for (var di2 = 0; di2 < this.drops.length; di2++) {
      var dr = this.drops[di2];
      dr.y += dr.vy / this.FPS; dr.age++;
      if (C.circleHit(pl.x, pl.y, 30, dr.x, dr.y, 14)) { dr.dead = true; this._applyDrop(dr.kind, dr.x, dr.y); }
      else if (dr.y > this.H + 40) dr.dead = true;
    }
    this.drops = this.drops.filter(function (x) { return !x.dead; });

    /* --- 粒子与飘字 --- */
    for (var pi = 0; pi < this.particles.length; pi++) {
      var pa = this.particles[pi]; pa.x += pa.vx / this.FPS; pa.y += pa.vy / this.FPS; pa.vx *= 0.97; pa.vy *= 0.97; pa.life--;
    }
    this.particles = this.particles.filter(function (x) { return x.life > 0; });
    for (var fi = 0; fi < this.floaters.length; fi++) { this.floaters[fi].y -= 0.5; this.floaters[fi].life--; }
    this.floaters = this.floaters.filter(function (x) { return x.life > 0; });
    if (this.shake > 0) this.shake *= 0.86;
    if (this.flashTimer > 0) this.flashTimer--;
    if (this.banner) { this.banner.frames--; if (this.banner.frames <= 0) this.banner = null; }

    /* --- 波次推进 --- */
    var w = cfg.waves[this.waveIndex];
    while (this.spawnIdx < this.waveQueue.length && this.waveQueue[this.spawnIdx].f <= this.waveFrame) {
      var spw = this.waveQueue[this.spawnIdx++];
      var jitter = (this.rng() * 2 - 1) * 14;
      this.spawnEnemy(spw.type, C.clamp(spw.x + jitter, 60, this.W - 60), undefined, {});
    }
    this.spawnDone = this.spawnIdx >= this.waveQueue.length;
    var bossAlive = false;
    for (var bj = 0; bj < this.enemies.length; bj++) if (!this.enemies[bj].dead && E.isBossType(this.enemies[bj].type)) bossAlive = true;
    if (this.spawnDone && this.enemies.length === 0 && !bossAlive && this.phase === 'playing') {
      var bonus = C.clearBonus(this.elapsedFrames, this.FPS, cfg.bonus, this.diff.scoreMult);
      st.score += bonus;
      this._floater(this.W / 2, 300, '波次肃清 +' + bonus, '#f6d27a');
      if (this.waveIndex >= cfg.waves.length - 1) { this._endRun(true); return; }
      this.pendingUpgrade = { offers: Wv.upgradeOffers(cfg, pl.weaponLevels, pl.lives), bonus: bonus, wave: this.waveIndex + 1 };
      this.phase = 'upgrade';
      return;
    }
    if (this.waveFrame >= w.maxFrames && this.phase === 'playing') { this._endRun(false, 'timeout'); }
  };

  Game.prototype._applyDrop = function (kind, x, y) {
    var pl = this.player, st = this.stats, cfg = this.cfg;
    if (kind === 'power') {
      var cur = pl.weaponLevels[pl.weapon] || 1, max = E.weaponMaxLevel(cfg, pl.weapon);
      if (cur < max) { pl.weaponLevels[pl.weapon] = cur + 1; this._floater(x, y - 20, E.weaponLabel(cfg, pl.weapon, cur + 1), '#7fd6ff'); }
      else { st.score += 500 * this.diff.scoreMult; this._floater(x, y - 20, '火力已满 +' + Math.round(500 * this.diff.scoreMult), '#7fd6ff'); }
    } else if (kind === 'heal') {
      if (pl.lives < (cfg.player.maxLives || 4)) { pl.lives++; this._floater(x, y - 20, '装甲修复 +1', '#8ef0c0'); }
      else { st.score += 800 * this.diff.scoreMult; this._floater(x, y - 20, '装甲已满 +' + Math.round(800 * this.diff.scoreMult), '#8ef0c0'); }
    } else {
      if (pl.bombs < 3) { pl.bombs++; this._floater(x, y - 20, '爆破弹 +1', '#ffd166'); }
      else { st.score += 600 * this.diff.scoreMult; this._floater(x, y - 20, '爆破弹已满 +' + Math.round(600 * this.diff.scoreMult), '#ffd166'); }
    }
    this._burst(x, y, 8, '#8ef0c0', 80);
  };

  Game.prototype.damageEnemy = function (e, dmg, byBomb) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hitFlash = 3;
    if (e.hp <= 0) { this.killEnemy(e, byBomb); return; }
    if (e.type === 'boss1' || e.type === 'boss2') { /* 阶段由 hp 推导 */ }
  };

  Game.prototype.killEnemy = function (e, byBomb) {
    if (e.dead) return;
    e.dead = true;
    var cfg = this.cfg, st = this.stats;
    st.kills++;
    st.combo = C.nextCombo(st.lastKillTick, this.tick, st.combo, cfg.combo.windowFrames, cfg.combo.max);
    st.lastKillTick = this.tick;
    if (st.combo > st.maxCombo) st.maxCombo = st.combo;
    var gain = C.scoreForKill(e.score || 0, st.combo, this.diff.scoreMult);
    st.score += gain;
    if (gain > 0) this._floater(e.x, e.y - 14, '+' + gain, st.combo >= 3 ? '#ffb347' : '#f6d27a');
    this._burst(e.x, e.y, E.isBossType(e.type) ? 60 : 16, E.isBossType(e.type) ? '#ffb347' : '#ff7b6b', E.isBossType(e.type) ? 320 : 160);
    if (E.isBossType(e.type)) { this.shake = 24; this.flashTimer = 12; this.banner = { text: (e.type === 'boss1' ? '刻耳柏洛斯' : '赫利俄斯') + ' 已被击破', frames: 150, boss: true }; }
    if (!byBomb && e.dropChance && this.rng() < e.dropChance) this._spawnDrop(e.x, e.y);
  };

  Game.prototype.explodeKamikaze = function (e) {
    if (e.dead) return;
    e.dead = true;
    this._burst(e.x, e.y, 22, '#ffb347', 220);
    this.shake = Math.max(this.shake, 9);
    var pl = this.player;
    if (C.circleHit(pl.x, pl.y, pl.r, e.x, e.y, e.blastRadius)) this.hurtPlayer(1);
  };

  Game.prototype.hurtPlayer = function (n) {
    var pl = this.player;
    if (pl.invuln > 0 || pl.dashFrames > 0) return;
    pl.lives -= n; pl.invuln = this.cfg.player.invulnFrames; pl.hitFlash = 10;
    this.shake = Math.max(this.shake, 11); this.flashTimer = 5;
    this.stats.combo = 0;
    this._burst(pl.x, pl.y, 14, '#ff7b6b', 180);
    if (pl.lives <= 0) { pl.lives = 0; this._endRun(false, 'destroyed'); }
  };

  Game.prototype.chooseUpgrade = function (idx) {
    if (this.phase !== 'upgrade' || !this.pendingUpgrade) return false;
    var offers = this.pendingUpgrade.offers;
    if (idx < 0 || idx >= offers.length) return false;
    var o = offers[idx], pl = this.player;
    if (o.kind === 'weapon') { pl.weapon = o.type; pl.weaponLevels[o.type] = o.level; }
    else if (o.kind === 'life') { pl.lives = Math.min(this.cfg.player.maxLives || 4, pl.lives + 1); }
    else if (o.kind === 'bomb') { pl.bombs = Math.min(3, pl.bombs + 1); }
    else if (o.kind === 'score') { this.stats.score += 1500 * this.diff.scoreMult; }
    this.picks.push(idx);
    this.pendingUpgrade = null;
    this.waveIndex++;
    this._startWave(this.waveIndex);
    this.phase = 'playing';
    return true;
  };

  Game.prototype._endRun = function (victory, reason) {
    this.phase = 'result';
    var st = this.stats, cfg = this.cfg, pl = this.player;
    var sec = this.elapsedFrames / this.FPS;
    var acc = C.accuracyOf(st.shots, st.hits);
    this.result = {
      victory: !!victory, reason: reason || '',
      score: st.score, kills: st.kills, shots: st.shots, hits: st.hits,
      accuracy: acc, maxCombo: st.maxCombo, seconds: sec,
      rank: victory ? C.rankOf(st.score, cfg.rank) : '—',
      difficulty: this.difficulty, difficultyLabel: this.diff.label,
      waveReached: this.waveIndex + 1, elapsedFrames: this.elapsedFrames, seed: this.seed,
      livesLeft: pl.lives, weapon: pl.weapon, weaponLevels: Object.assign({}, pl.weaponLevels)
    };
    this.enemyBullets = [];
    this.phase = 'result';
  };

  Game.prototype.advance = function (n) {
    if (!this.player) return;
    var i, t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
    for (i = 0; i < n; i++) {
      if (this.phase !== 'playing') break;
      this.stepPlaying();
    }
    if (t0) {
      var el = performance.now() - t0;
      this.perf.frames += n; this.perf.totalMs += el; if (el > this.perf.maxMs) this.perf.maxMs = el;
    }
  };

  Game.prototype.autoPlay = function (opts) {
    opts = opts || {};
    var maxFrames = opts.maxFrames || 60000;
    this.startRun({ seed: opts.seed, difficulty: opts.difficulty });
    var guard = 0;
    while ((this.phase === 'playing' || this.phase === 'upgrade') && guard++ < maxFrames) {
      if (this.phase === 'upgrade') this.chooseUpgrade(AI.botChooseUpgrade(this.pendingUpgrade.offers));
      else {
        this.input = AI.botInput(this, this.tick);
        this.advance(1);
      }
    }
    return { frames: this.elapsedFrames, snapshot: this.snapshot(), result: this.result };
  };

  Game.prototype.snapshot = function () {
    var st = this.stats || { score: 0, kills: 0, shots: 0, hits: 0, combo: 0, maxCombo: 0 };
    var pl = this.player;
    var enemyInfo = [];
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      enemyInfo.push({ id: e.id, type: e.type, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, hp: Math.round(e.hp * 10) / 10, hpMax: e.hpMax, bossPhase: E.isBossType(e.type) ? AI.bossPhase(e) : 0 });
    }
    return {
      tick: this.tick, elapsedFrames: this.elapsedFrames, phase: this.phase, difficulty: this.difficulty, seed: this.seed,
      wave: this.waveIndex + 1, waveTitle: this.waveTitle, waveFrame: this.waveFrame,
      score: st.score, kills: st.kills, shots: st.shots, hits: st.hits,
      accuracy: C.accuracyOf(st.shots, st.hits), combo: st.combo, maxCombo: st.maxCombo,
      player: pl ? { x: Math.round(pl.x * 10) / 10, y: Math.round(pl.y * 10) / 10, lives: pl.lives, weapon: pl.weapon, weaponLevels: Object.assign({}, pl.weaponLevels), bombs: pl.bombs, dashCharges: pl.dashCharges, invuln: pl.invuln } : null,
      enemies: enemyInfo,
      counts: { enemies: this.enemies.length, enemyBullets: this.enemyBullets.length, playerBullets: this.playerBullets.length, drops: this.drops.length, particles: this.particles.length },
      pendingUpgrade: this.pendingUpgrade,
      result: this.result ? Object.assign({}, this.result) : null,
      rngCalls: this.rngCalls
    };
  };

  Game.prototype.stateHash = function () {
    var pl = this.player, st = this.stats, parts = [];
    parts.push(this.tick, this.phase || '', this.waveIndex, this.waveFrame, this.spawnIdx, this.elapsedFrames, this.rngCalls, this.difficulty);
    if (st) parts.push(st.score, st.kills, st.shots, st.hits, st.combo, st.maxCombo, st.lastKillTick);
    if (pl) parts.push(pl.x.toFixed(2), pl.y.toFixed(2), pl.lives, pl.weapon, JSON.stringify(pl.weaponLevels), pl.bombs, pl.dashCharges, pl.dashFrames, pl.invuln, pl.fireCooldown);
    parts.push(this.playerBullets.length, this.enemyBullets.length, this.drops.length);
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      parts.push(e.id, e.type, e.hp.toFixed(2), e.x.toFixed(1), e.y.toFixed(1), e.age);
    }
    for (var j = 0; j < this.enemyBullets.length; j++) parts.push(Math.round(this.enemyBullets[j].x), Math.round(this.enemyBullets[j].y));
    for (var k = 0; k < this.playerBullets.length; k++) parts.push(Math.round(this.playerBullets[k].x), Math.round(this.playerBullets[k].y));
    return C.hashString(parts.join('|'));
  };

  SG.Game = Game;
})(typeof globalThis !== 'undefined' ? globalThis : window);
