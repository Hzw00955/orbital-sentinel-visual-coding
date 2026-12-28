/* 星港残响 · 轨道突围 — 起始工程骨架（skeleton/src/main.js）
 * 这里只有：页面接线、输入表、60Hz 固定步长循环占位、占位绘制。
 * 需要你实现的（见 00_需求.md R1–R16）：
 *   波表/Boss/敌机 AI、武器与升级、碰撞/计分/连击/清场、掉落、
 *   回放录制/导入、导出战绩卡 PNG / CSV / 回放 JSON、存档、无障碍、
 *   性能对象池与全部验收口径（03_验收材料/rubric.md）。
 */
(function () {
  'use strict';
  var W = 1280, H = 720, STEP = 1 / 60;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var hud = document.getElementById('hud');

  // ---- 占位状态（示例数据，非正式数值；正式数值见 data/stage_config.json）----
  var state = { tick: 0, phase: 'title', player: { x: W / 2, y: 620 }, t: 0, acc: 0, last: 0 };

  // ---- 输入表（键位约定与参考成品一致，见 01_输入素材/docs/操作说明.md）----
  var keys = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false };
  var KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'fire', KeyJ: 'fire', ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash', KeyX: 'bomb', KeyL: 'bomb' };
  window.addEventListener('keydown', function (e) { var k = KEYMAP[e.code]; if (k) { keys[k] = true; e.preventDefault(); } });
  window.addEventListener('keyup', function (e) { var k = KEYMAP[e.code]; if (k) keys[k] = false; });
  window.addEventListener('blur', function () { for (var k in keys) keys[k] = false; });

  // ---- 占位逻辑步：只做移动与计数，其余留空 ----
  function advance(n) {
    for (var i = 0; i < n; i++) {
      state.tick++;
      var p = state.player;
      if (keys.left) p.x -= 6;
      if (keys.right) p.x += 6;
      if (keys.up) p.y -= 6;
      if (keys.down) p.y += 6;
      p.x = Math.max(24, Math.min(W - 24, p.x));
      p.y = Math.max(80, Math.min(H - 24, p.y));
      // TODO: 射击 / 冲刺 / 爆破弹 / 敌人更新 / 碰撞 / 波次 / 掉落 / 计分 / 连击 / 结算
    }
  }

  // ---- 占位绘制：星空点 + 青色三角玩家 + 红色方块敌人注释 ----
  function draw() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#040915'); g.addColorStop(1, '#1b2a5e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (state.phase === 'title') {
      ctx.fillStyle = '#eaf2ff'; ctx.textAlign = 'center';
      ctx.font = 'bold 46px "Microsoft YaHei", sans-serif';
      ctx.fillText('星港残响 · 轨道突围', W / 2, 280);
      ctx.font = '18px "Microsoft YaHei", sans-serif'; ctx.fillStyle = '#9fb4d8';
      ctx.fillText('起始工程 skeleton：按 00_需求.md 实现全部需求（按 Enter / 点击开始待实现）', W / 2, 330);
      return;
    }
    var p = state.player;
    ctx.fillStyle = '#49c5ff';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 20); ctx.lineTo(p.x + 14, p.y + 16); ctx.lineTo(p.x - 14, p.y + 16); ctx.closePath(); ctx.fill();
    // 占位敌人方块（仅示意层级；真实敌机造型见 01_输入素材/design/）
    ctx.fillStyle = 'rgba(255,123,107,0.9)';
    ctx.fillRect(200, 120 + (state.tick % 120), 28, 28);
    ctx.fillRect(1040, 160 + ((state.tick * 0.7) % 120), 28, 28);
    // 占位 HUD 文本
    ctx.textAlign = 'left'; ctx.fillStyle = '#eaf2ff'; ctx.font = '14px "Microsoft YaHei", sans-serif';
    ctx.fillText('tick ' + state.tick + ' · 起始工程占位绘制', 24, 40);
    hud.textContent = '得分 0 · 连击 x0 · 第 1/10 波 · 生命 ♥♥♥ · 武器 散射 Lv.1 · 爆破弹 x1（占位）';
  }

  function frame(ts) {
    if (!state.last) state.last = ts;
    var dt = Math.min(0.25, (ts - state.last) / 1000); state.last = ts;
    state.acc += dt;
    while (state.acc >= STEP) { advance(1); state.acc -= STEP; }
    draw();
    requestAnimationFrame(frame);
  }

  document.getElementById('btn-step').addEventListener('click', function () { state.phase = 'playing'; advance(1); draw(); });
  document.getElementById('btn-reset').addEventListener('click', function () { state.tick = 0; state.player = { x: W / 2, y: 620 }; draw(); });

  // 测试接口占位：参考成品暴露 window.__sg（startRun / autoPlay / snapshot / stateHash / exportReplay ...）
  window.__sg = { skeleton: true, state: function () { return { tick: state.tick, phase: state.phase }; }, advance: advance };
  requestAnimationFrame(frame);
})();
