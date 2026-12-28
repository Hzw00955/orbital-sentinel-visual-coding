// 星港残响 · 轨道突围 — 回放一致性验证（Node 20+）
import fs from 'node:fs';
import path from 'node:path';
import { loadSG, makeReporter, readJson, PKG, HERE } from './lib.mjs';
const SG = loadSG();
const rep = makeReporter('replay');
const cfg = SG.CONFIG;

// 1) 交付的演示回放（01_输入素材/data/demo_replay.json）必须可重放且末帧哈希一致
const demo = readJson('01_输入素材/data/demo_replay.json');
rep.eq(demo.version, 1, 'demo.version = 1');
rep.eq(demo.seed, 42, 'demo.seed = 42');
rep.eq(demo.difficulty, 'standard', 'demo.difficulty = standard');
rep.check(Array.isArray(demo.masks) && demo.masks.length === demo.frames, 'masks 数量 = frames', { masks: demo.masks && demo.masks.length, frames: demo.frames });
rep.eq(demo.frames, 12010, 'demo.frames = 12010');
rep.check(demo.masks.every((m) => Number.isInteger(m) && m >= 0 && m <= 127), 'masks 均为 0..127 整数');
const r1 = SG.Replay.run(cfg, demo);
const r2 = SG.Replay.run(cfg, demo);
rep.check(r1.hashMatch, '演示回放末帧哈希与录制一致', { hash: r1.hash, want: demo.stateHash });
rep.eq(r1.hash, r2.hash, '两次重放哈希一致');
rep.eq(r1.frames, demo.frames, '重放帧数 = 录制帧数');
rep.eq(r1.usedMasks, demo.frames, '全部 masks 被消费');
rep.check(r1.result && r1.result.victory === true, '演示回放结果为胜利');
rep.eq(r1.result.score, demo.result.score, '演示回放得分一致');
rep.eq(r1.result.rank, 'S', '演示回放评级 S');
rep.eq(r1.result.kills, 89, '演示回放击杀 89');
rep.eq(r1.usedPicks, demo.picks.length, 'picks 全部被消费');

// 2) 现场用内置 bot 跑一局并录制，再重放：末帧哈希一致
const g = new SG.Game(cfg);
const run = g.autoPlay({ seed: 42, difficulty: 'standard', maxFrames: 60000 });
rep.check(run.result && run.result.victory, 'bot 标准难度 seed=42 通关');
rep.eq(run.result.score, 120314, 'bot 标准难度 seed=42 得分 120314');
rep.eq(run.result.rank, 'S', 'bot 标准难度 seed=42 评级 S');
const rec = SG.Replay.record(g, { createdAt: '2026-12-28T12:00:00.000Z' });
rep.eq(rec.frames, 12010, '录制帧数 12010');
rep.eq(rec.masks.length, 12010, '录制 masks 12010');
rep.check(Array.isArray(rec.picks) && rec.picks.length === 9, '录制 picks 9 次升级');
const rep1 = SG.Replay.run(cfg, rec);
rep.check(rep1.hashMatch, '现场录制的回放末帧哈希一致', { hash: rep1.hash, recorded: rec.stateHash });
rep.eq(rep1.usedMasks, rec.masks.length, '现场录制 masks 全部被消费');
rep.eq(rec.stateHash, demo.stateHash, '现场录制与交付演示回放的末帧哈希相同');
rep.eq(rep1.result.score, 120314, '重放得分一致');

// 3) 回放过程没有任何 "额外帧"：录制帧数 == 重放帧数
rep.eq(rep1.frames, rec.frames, '重放帧数 == 录制帧数');

// 4) 输出报告
const report = {
  ok: rep.state.failed === 0,
  checkedAt: new Date().toISOString(),
  demo: { file: '01_输入素材/data/demo_replay.json', frames: demo.frames, masks: demo.masks.length, picks: demo.picks.length, stateHash: demo.stateHash, replayHash: r1.hash, hashMatch: r1.hashMatch, score: r1.result.score, rank: r1.result.rank },
  live: { seed: rec.seed, difficulty: rec.difficulty, frames: rec.frames, stateHash: rec.stateHash, replayHash: rep1.hash, hashMatch: rep1.hashMatch, score: rep1.result.score, rank: rep1.result.rank, picks: rec.picks },
  passed: rep.state.passed, failed: rep.state.failed
};
fs.writeFileSync(path.join(HERE, 'replay_report.json'), JSON.stringify(report, null, 2), 'utf8');
rep.done();
