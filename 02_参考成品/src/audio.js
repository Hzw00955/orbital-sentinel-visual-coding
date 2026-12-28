/* 星港残响 · 轨道突围 — audio.js：WebAudio 程序合成音效（无外部音频文件，静音/不支持时安全降级）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  function Audio() { this.ctx = null; this.muted = false; this.master = null; this.supported = !!(root.AudioContext || root.webkitAudioContext); this.last = {}; }
  Audio.prototype.unlock = function () {
    if (!this.supported) return false;
    try {
      if (!this.ctx) {
        var AC = root.AudioContext || root.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.16; this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    } catch (e) { this.supported = false; return false; }
  };
  Audio.prototype.tone = function (name, freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ctx) return;
    var now = this.ctx.currentTime, gap = { shoot: 0.05, hit: 0.04, explode: 0.06, hurt: 0.1, pickup: 0.05, click: 0.03, boss: 0.25 }[name] || 0;
    if (this.last[name] && now - this.last[name] < gap) return;
    this.last[name] = now;
    try {
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, now);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
      g.gain.setValueAtTime(vol || 0.3, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + dur + 0.02);
    } catch (e) {}
  };
  Audio.prototype.shoot = function (w) { this.tone('shoot', w === 'homing' ? 520 : (w === 'pierce' ? 900 : 720), 0.06, 'square', 0.12, w === 'pierce' ? 1300 : 420); };
  Audio.prototype.hit = function () { this.tone('hit', 240, 0.03, 'square', 0.06, 180); };
  Audio.prototype.explode = function (big) { this.tone('explode', big ? 110 : 170, big ? 0.38 : 0.16, 'sawtooth', big ? 0.5 : 0.3, 40); };
  Audio.prototype.hurt = function () { this.tone('hurt', 320, 0.24, 'sawtooth', 0.5, 70); };
  Audio.prototype.pickup = function () { this.tone('pickup', 660, 0.14, 'triangle', 0.35, 1320); };
  Audio.prototype.click = function () { this.tone('click', 880, 0.05, 'square', 0.15, 660); };
  Audio.prototype.upgrade = function () { this.tone('pickup', 523, 0.3, 'triangle', 0.4, 1046); };
  Audio.prototype.bossAlarm = function () { this.tone('boss', 180, 0.6, 'sawtooth', 0.4, 240); };
  Audio.prototype.win = function () { this.tone('upgrade', 784, 0.5, 'triangle', 0.45, 1568); };
  Audio.prototype.lose = function () { this.tone('hurt', 220, 0.5, 'sawtooth', 0.4, 80); };
  SG.Audio = Audio;
})(typeof globalThis !== 'undefined' ? globalThis : window);
