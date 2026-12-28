// 星港残响 · 轨道突围 — 纯函数单元测试（Node 20+，无第三方依赖）
import { loadSG, makeReporter } from './lib.mjs';
const SG = loadSG();
const C = SG.core, E = SG.Entities, W = SG.Waves, R = SG.Replay, cfg = SG.CONFIG;
const rep = makeReporter('units');
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

test('T1 mulberry32 固定种子向量与确定性', () => {
  const r = C.mulberry32(42);
  const v = [0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423];
  for (let i = 0; i < v.length; i++) { const got = r(); rep.check(Math.abs(got - v[i]) < 1e-12, 'mulberry32(42) 第 ' + (i + 1) + ' 个值', { got, want: v[i] }); }
  const a = C.mulberry32(7), b = C.mulberry32(7);
  for (let i = 0; i < 50; i++) rep.check(a() === b(), '相同种子序列一致 @' + i);
  const s1 = C.mulberry32(42), s2 = C.mulberry32(43);
  rep.check(s1() !== s2(), '不同种子首个值不同');
});

test('T2 FNV-1a 32-bit 哈希向量', () => {
  rep.eq(C.hashString('星港残响'), '142a12df', 'hashString(星港残响)');
  const r2 = C.mulberry32(42), arr = [];
  for (let i = 0; i < 1000; i++) arr.push(r2().toFixed(8));
  rep.eq(C.hashString(arr.join(',')), 'dcc656a0', '1000 步 RNG 序列哈希');
  rep.eq(C.hashString(''), '811c9dc5', '空串 = FNV offset basis');
});

test('T3 clamp 与 circleHit 边界', () => {
  rep.eq(C.clamp(-1, 0, 10), 0, 'clamp 下界');
  rep.eq(C.clamp(11, 0, 10), 10, 'clamp 上界');
  rep.eq(C.clamp(5, 0, 10), 5, 'clamp 区间内');
  rep.check(C.circleHit(0, 0, 5, 8, 0, 3), '外切（距离=半径和）算命中');
  rep.check(!C.circleHit(0, 0, 5, 8.001, 0, 3), '超出 0.001 不算命中');
  rep.check(C.circleHit(5, 5, 1, 5, 5, 1), '同心圆命中');
});

test('T4 scoreForKill 连击倍率与取整', () => {
  rep.eq(C.scoreForKill(100, 1, 1), 100, '基础 100 x1 x1');
  rep.eq(C.scoreForKill(100, 3, 1), 300, '连击 x3');
  rep.eq(C.scoreForKill(100, 5, 1.5), 750, '连击 x5 x1.5');
  rep.eq(C.scoreForKill(33, 2, 0.8), 53, '33*2*0.8=52.8 → 53（四舍五入）');
});

test('T5 nextCombo 连击窗口与上限', () => {
  rep.eq(C.nextCombo(-1, 500, 0, 120, 5), 1, '首次击杀 = 1');
  rep.eq(C.nextCombo(100, 220, 2, 120, 5), 3, '间隔恰好 120 帧仍连击');
  rep.eq(C.nextCombo(100, 221, 2, 120, 5), 1, '间隔 121 帧断连');
  rep.eq(C.nextCombo(100, 110, 5, 120, 5), 5, '上限 5 不再增长');
  rep.eq(C.nextCombo(100, 100, 1, 120, 5), 2, '同帧再击杀也连击');
});

test('T6 clearBonus 通关奖励公式', () => {
  const b = { clearBase: 3000, parSeconds: 480, perSecond: 10 };
  rep.eq(C.clearBonus(0, 60, b, 1), 7800, '0 秒通关 = 3000+480*10');
  rep.eq(C.clearBonus(480 * 60, 60, b, 1), 3000, '恰好 480 秒 = 底分 3000');
  rep.eq(C.clearBonus(600 * 60, 60, b, 1.5), 4500, '超时只给底分，再乘难度倍率');
  rep.eq(C.clearBonus(100 * 60, 60, b, 0.8), Math.round((3000 + 380 * 10) * 0.8), '380 秒剩余 x0.8 倍率');
});

test('T7 rankOf 评级阈值', () => {
  rep.eq(C.rankOf(100000, cfg.rank), 'S', 'S 下界含等号');
  rep.eq(C.rankOf(99999, cfg.rank), 'A', '99999 → A');
  rep.eq(C.rankOf(70000, cfg.rank), 'A', 'A 下界含等号');
  rep.eq(C.rankOf(69999, cfg.rank), 'B', '69999 → B');
  rep.eq(C.rankOf(45000, cfg.rank), 'B', 'B 下界含等号');
  rep.eq(C.rankOf(44999, cfg.rank), 'C', '44999 → C');
  rep.eq(C.rankOf(0, cfg.rank), 'C', '0 分 → C');
});

test('T8 formatTime 与 accuracyOf', () => {
  rep.eq(C.formatTime(12010, 60), '3:20.2', '12010 帧 = 3:20.2');
  rep.eq(C.formatTime(0, 60), '0:00.0', '0 帧');
  rep.eq(C.formatTime(3599, 60), '1:00.0', '59.98s 四舍五入进位到 1:00.0');
  rep.eq(C.formatTime(3610, 60), '1:00.2', '跨越 1 分钟');
  rep.eq(C.accuracyOf(0, 0), 0, '0 发射 = 0');
  rep.check(Math.abs(C.accuracyOf(2623, 1012) - 0.38581776591688904) < 1e-12, '命中率 1012/2623');
  rep.eq(C.accuracyOf(10, 20), 1, '命中率上限 1');
});

test('T9 csvEscape 与 buildCsv（BOM/表头/转义）', () => {
  rep.eq(C.csvEscape('a,b'), '"a,b"', '逗号需引号');
  rep.eq(C.csvEscape('a"b'), '"a""b"', '引号双写');
  rep.eq(C.csvEscape('a\nb'), '"a\nb"', '换行需引号');
  rep.eq(C.csvEscape('plain'), 'plain', '普通串不加引号');
  rep.eq(C.CSV_HEADER.length, 9, 'CSV 9 列');
  const csv = C.buildCsv([{ time: '2026-12-28 21:00:00', difficulty: '标准', result: '胜利', score: 120314, kills: 89, accuracy: 0.385818, maxCombo: 5, seconds: 200.1667, rank: 'S' }]);
  const lines = csv.split('\r\n');
  rep.eq(lines[0], '\uFEFF时间,难度,结果,得分,击杀,命中率,最大连击,用时秒,评级', '首行 BOM + 表头');
  rep.eq(lines[1], '2026-12-28 21:00:00,标准,胜利,120314,89,38.6%,5,200.17,S', '数据行');
  rep.eq(lines[2], '', 'CRLF 结尾空行');
  const tricky = C.buildCsv([{ time: 'x,y', difficulty: '"v"', result: 'a\nb', score: 1, kills: 2, accuracy: 1, maxCombo: 3, seconds: 4, rank: 'C' }]);
  rep.check(tricky.includes('"x,y"') && tricky.includes('"""v"""') && tricky.includes('"a\nb"'), '特殊字符转义');
});

test('T10 normalizeSeed 规范化', () => {
  rep.eq(C.normalizeSeed('42', 7), 42, '字符串数字');
  rep.eq(C.normalizeSeed('abc', 7), 7, '非数字用 fallback');
  rep.eq(C.normalizeSeed(NaN, 7), 7, 'NaN 用 fallback');
  rep.eq(C.normalizeSeed(-42, 7), 42, '负数取绝对值');
  rep.eq(C.normalizeSeed(42.9, 7), 42, '小数向下取整');
  rep.eq(C.normalizeSeed('', 7), 7, '空串用 fallback');
});

test('T11 weaponMaxLevel 与 weaponLabel', () => {
  rep.eq(C.weaponMaxLevel(cfg, 'spread'), 3, 'spread 三级');
  rep.eq(C.weaponMaxLevel(cfg, 'homing'), 3, 'homing 三级');
  rep.eq(C.weaponMaxLevel(cfg, 'pierce'), 3, 'pierce 三级');
  rep.eq(E.weaponLabel(cfg, 'spread', 2), '散 散射 Lv.2', 'weaponLabel spread Lv2');
  rep.check(E.weaponLabel(cfg, 'homing', 1).includes('Lv.1'), 'weaponLabel homing Lv1');
  const ws = E.weaponSpec(cfg, 'pierce', 99);
  rep.eq(ws.level, 3, 'weaponSpec 等级封顶 3');
  rep.eq(E.isBossType('boss1') && E.isBossType('boss2') && !E.isBossType('scout'), true, 'isBossType');
});

test('T12 validateStageConfig 合法通过、破坏能报错', () => {
  rep.eq(C.validateStageConfig(cfg), [], '内置配置合法');
  const bad1 = JSON.parse(JSON.stringify(cfg)); bad1.fps = 30;
  rep.check(C.validateStageConfig(bad1).includes('fps must be 60'), 'fps 非 60 报错');
  const bad2 = JSON.parse(JSON.stringify(cfg)); bad2.waves.pop();
  rep.check(C.validateStageConfig(bad2).includes('waves must be 10'), '波次数量不对报错');
  const bad3 = JSON.parse(JSON.stringify(cfg)); bad3.waves[4].boss = undefined;
  rep.check(C.validateStageConfig(bad3).includes('wave 5 and 10 must be bosses'), 'Boss 波缺失报错');
  const bad4 = JSON.parse(JSON.stringify(cfg)); bad4.waves[0].spawns[0].xs = [];
  rep.check(C.validateStageConfig(bad4).some((e) => e.includes('spawn count/xs mismatch')), '出生点数量不匹配报错');
  const bad5 = JSON.parse(JSON.stringify(cfg)); bad5.weapons.spread.levels.pop();
  rep.check(C.validateStageConfig(bad5).some((e) => e.includes('spread must have 3 levels')), '武器等级不足报错');
  const bad6 = JSON.parse(JSON.stringify(cfg)); bad6.combo.max = 4;
  rep.check(C.validateStageConfig(bad6).includes('combo max must be 5'), '连击上限非 5 报错');
});

test('T13 Entities.buildVolley 弹道生成', () => {
  const s1 = E.buildVolley(cfg, 'spread', 1, 640, 620);
  rep.eq(s1.length, 2, 'spread Lv1 两发');
  rep.check(s1[0].vx < 0 && s1[1].vx > 0, '两发左右对称');
  const s3 = E.buildVolley(cfg, 'spread', 3, 640, 620);
  rep.eq(s3.length, 5, 'spread Lv3 五发');
  rep.eq(s3[2].vx, 0, '中间发垂直');
  const h1 = E.buildVolley(cfg, 'homing', 1, 640, 620);
  const h2 = E.buildVolley(cfg, 'homing', 2, 640, 620);
  const h3 = E.buildVolley(cfg, 'homing', 3, 640, 620);
  rep.check(h1.length === 1 && h2.length === 2 && h3.length === 2, 'homing 数量 1/2/2');
  rep.eq(h3[0].dmg, 3, 'homing Lv3 伤害 3');
  const p3 = E.buildVolley(cfg, 'pierce', 3, 640, 620);
  rep.check(p3.length === 1 && p3[0].dmg === 5 && p3[0].pierce === 3 && p3[0].vy < 0, 'pierce Lv3 伤害 5 穿透 3');
});

test('T14 Waves.buildQueue / totalEnemies / isBossWave', () => {
  rep.eq(cfg.waves.length, 10, '10 波');
  rep.check(W.isBossWave(cfg.waves[4]) && W.isBossWave(cfg.waves[9]), '第 5/10 波为 Boss');
  rep.check(!W.isBossWave(cfg.waves[0]) && !W.isBossWave(cfg.waves[5]), '其余不是 Boss 波');
  const q = W.buildQueue(cfg.waves[0]);
  rep.eq(q.length, W.totalEnemies(cfg.waves[0]), '队列长度 = totalEnemies');
  for (let i = 1; i < q.length; i++) rep.check(q[i - 1].f <= q[i].f, '队列按出现帧升序');
  const total = cfg.waves.reduce((n, w) => n + W.totalEnemies(w), 0);
  rep.eq(total, 90, '10 波共 90 只敌机');
  const q5 = W.buildQueue(cfg.waves[4]);
  rep.check(q5.length === 1 && q5[0].type === 'boss1', '第 5 波单 Boss1');
  const q10 = W.buildQueue(cfg.waves[9]);
  rep.check(q10.length === 1 && q10[0].type === 'boss2', '第 10 波单 Boss2');
});

test('T15 Waves.upgradeOffers 三选一', () => {
  const o0 = W.upgradeOffers(cfg, { spread: 1, homing: 1, pierce: 1 }, 3);
  rep.eq(o0.length, 3, '初始给 3 项');
  rep.eq(o0.map((x) => x.type).join(','), 'spread,homing,pierce', '初始三项 = 三种武器');
  const oMax = W.upgradeOffers(cfg, { spread: 3, homing: 3, pierce: 3 }, 3);
  rep.eq(oMax.length, 3, '武器满级仍给 3 项');
  rep.check(oMax.every((x) => x.kind !== 'weapon'), '满级后无武器项');
  rep.check(oMax.some((x) => x.kind === 'life') && oMax.some((x) => x.kind === 'bomb'), '满级给补给项');
  const oLife = W.upgradeOffers(cfg, { spread: 3, homing: 3, pierce: 3 }, 5);
  rep.check(!oLife.some((x) => x.kind === 'life'), '生命已满不给 life');
});

test('T16 Replay 位掩码往返', () => {
  const combos = [
    { left: true, right: false, up: false, down: false, fire: false, dash: false, bomb: false },
    { left: false, right: true, up: false, down: true, fire: false, dash: false, bomb: true },
    { left: true, right: true, up: true, down: true, fire: true, dash: true, bomb: true },
    { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false }
  ];
  for (const inp of combos) {
    const back = R.inputFromMask(R.maskFromInput(inp));
    rep.eq(back, inp, 'mask 往返 ' + JSON.stringify(inp));
  }
  rep.eq(R.maskFromInput(combos[0]), 1, 'left → bit1');
  rep.eq(R.maskFromInput(combos[1]), 2 + 8 + 64, 'right+down+bomb → 74');
  rep.eq(R.maskFromInput(combos[2]), 127, '全按下 → 127');
});

let passed = 0;
for (const t of tests) {
  const before = rep.state.failed;
  t.fn();
  if (rep.state.failed === before) { passed++; console.log('  [OK] ' + t.name); }
}
console.log(`units: ${passed}/${tests.length} tests passed, ${rep.state.passed} assertions, ${rep.state.failed} failed`);
if (rep.state.failed !== 0) process.exitCode = 1;
