/* 星港残响 · 轨道突围 — replay.js：输入掩码、录屏回放与跨进程一致性验证（无 DOM）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  var BITS = [['left', 1], ['right', 2], ['up', 4], ['down', 8], ['fire', 16], ['dash', 32], ['bomb', 64]];

  function maskFromInput(inp) {
    var m = 0;
    for (var i = 0; i < BITS.length; i++) if (inp && inp[BITS[i][0]]) m |= BITS[i][1];
    return m;
  }
  function inputFromMask(m) {
    var o = {};
    for (var i = 0; i < BITS.length; i++) o[BITS[i][0]] = !!(m & BITS[i][1]);
    return o;
  }
  /* 录制一轮运行的完整输入轨迹（逐帧掩码 + 波间选择 + 末帧状态哈希）。 */
  function record(game, opts) {
    opts = opts || {};
    return {
      version: 1, seed: game.seed, difficulty: game.difficulty,
      frames: game.inputLog.length, masks: game.inputLog.slice(), picks: game.picks.slice(),
      stateHash: game.stateHash(), result: game.result ? Object.assign({}, game.result) : null,
      createdAt: opts.createdAt || ''
    };
  }
  /* 在全新 Game 实例中逐帧重放；返回末帧哈希与是否与录制时一致。 */
  function run(cfg, data, opts) {
    opts = opts || {};
    var g = new SG.Game(cfg);
    g.startRun({ seed: data.seed, difficulty: data.difficulty });
    var fi = 0, pi = 0, guard = 0, limit = (data.masks ? data.masks.length : 0) + 5000;
    while (g.phase !== 'result' && guard++ < limit) {
      if (g.phase === 'upgrade') {
        var pick = data.picks && data.picks[pi];
        if (typeof pick !== 'number') pick = 0;
        pi++;
        g.chooseUpgrade(pick);
      } else {
        var mask = data.masks && fi < data.masks.length ? data.masks[fi] : 0;
        fi++;
        g.input = inputFromMask(mask);
        g.advance(1);
      }
    }
    var h = g.stateHash();
    return {
      game: g, hash: h, hashMatch: h === data.stateHash,
      usedMasks: fi, usedPicks: pi, frames: g.inputLog.length,
      finalState: g.snapshot(), result: g.result
    };
  }
  SG.Replay = { maskFromInput: maskFromInput, inputFromMask: inputFromMask, record: record, run: run };
})(typeof globalThis !== 'undefined' ? globalThis : window);
