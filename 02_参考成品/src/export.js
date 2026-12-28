/* 星港守卫 · 轨道突围 — export.js：战绩卡 PNG（1200×675）与战绩 CSV 的生成（纯函数式绘制）。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  var C = SG.core;

  function fmtStamp(d) {
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  function fmtLocal(d) {
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function drawResultCard(result, when, cfg) {
    var W = cfg.export.cardW, H = cfg.export.cardH;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#060b1e'); g.addColorStop(0.55, '#0c1a3c'); g.addColorStop(1, '#1a1233');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var n1 = ctx.createRadialGradient(170, 130, 10, 170, 130, 420);
    n1.addColorStop(0, 'rgba(60,170,230,0.28)'); n1.addColorStop(1, 'rgba(60,170,230,0)');
    ctx.fillStyle = n1; ctx.fillRect(0, 0, W, H);
    var n2 = ctx.createRadialGradient(1050, 580, 10, 1050, 580, 400);
    n2.addColorStop(0, 'rgba(170,90,230,0.25)'); n2.addColorStop(1, 'rgba(170,90,230,0)');
    ctx.fillStyle = n2; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(140,210,255,0.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.fillStyle = '#8fc7ff'; ctx.font = '600 22px "Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText('星港守卫 · 轨道突围  —  战绩卡', 60, 82);
    ctx.fillStyle = 'rgba(200,225,255,0.7)'; ctx.font = '16px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText('ORBITAL SENTINEL · Visual Coding 网页游戏 · 太空射击 · 专家题参考成品', 60, 112);

    var win = result.victory;
    ctx.fillStyle = win ? '#8ff3c0' : '#ff8a9a'; ctx.font = '700 46px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText(win ? '突击成功 · 星港已守住' : '机体损毁 · 任务失败', 60, 186);
    ctx.fillStyle = 'rgba(200,225,255,0.75)'; ctx.font = '18px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText('难度 ' + result.difficultyLabel + '  ·  用时 ' + C.formatTime(result.elapsedFrames, cfg.fps) + '  ·  波次 ' + result.waveReached + '/5', 60, 220);

    ctx.save();
    ctx.translate(W - 185, 255);
    ctx.shadowColor = win ? '#ffd166' : '#ff7a8a'; ctx.shadowBlur = 30;
    ctx.strokeStyle = win ? '#ffd166' : '#ff7a8a'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 105, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = win ? '#ffd166' : '#ff8a9a'; ctx.font = '800 120px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(result.rank, 0, 6);
    ctx.restore();
    ctx.fillStyle = 'rgba(200,225,255,0.75)'; ctx.font = '16px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('评级', W - 185, 388);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

    var rows = [
      ['得分', String(result.score)],
      ['击杀', String(result.kills)],
      ['命中率', (result.accuracy * 100).toFixed(1) + '%'],
      ['最大连击', 'x' + result.maxCombo],
      ['通关奖励', '+' + result.bonus],
      ['种子', String(result.seed)]
    ];
    for (var i = 0; i < rows.length; i++) {
      var col = i % 2, row = Math.floor(i / 2);
      var x = 70 + col * 330, y = 286 + row * 92;
      ctx.fillStyle = 'rgba(150,190,240,0.72)'; ctx.font = '17px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText(rows[i][0], x, y);
      ctx.fillStyle = '#f2f8ff'; ctx.font = '700 40px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.fillText(rows[i][1], x, y + 42);
    }
    ctx.strokeStyle = 'rgba(140,210,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(60, 566); ctx.lineTo(W - 60, 566); ctx.stroke();
    ctx.fillStyle = 'rgba(170,205,245,0.65)'; ctx.font = '16px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText('战绩时间 ' + fmtLocal(when) + '  ·  种子 ' + result.seed + '  ·  本卡由页面本地导出（无外部请求）', 60, 604);
    ctx.fillText('参考成品 · 纯静态零依赖 · Canvas2D 手绘矢量 · 固定步长 60Hz', 60, 634);
    return cv;
  }

  SG.exportKit = {
    fmtStamp: fmtStamp, fmtLocal: fmtLocal,
    drawResultCard: drawResultCard,
    buildCsv: C.buildCsv
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
