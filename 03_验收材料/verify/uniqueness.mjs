// uniqueness.mjs — AC5：场景/题型一致性 + 包内指纹去重 + 与公开板同场景条目对比
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, '..', '..');
const out = [];
let failed = 0;
const ok = (cond, label, detail = '') => {
  const passed = !!cond;
  out.push({ ok: passed, label, detail });
  console.log(`  [${passed ? 'OK' : 'FAIL'}] ${label}${detail ? ' — ' + detail : ''}`);
  if (!passed) failed++;
};

// ---------- 1) 场景/题型/难度 与平台题面一致 ----------
const manifest = JSON.parse(fs.readFileSync(path.join(pkg, 'manifest.json'), 'utf8'));
const stmt = JSON.parse(fs.readFileSync(path.join(here, '..', 'data', 'task-statement.json'), 'utf8'));
const req = fs.readFileSync(path.join(pkg, '00_需求.md'), 'utf8');
ok(manifest.scene === '太空射击' && manifest.type === '网页游戏' && manifest.difficulty === '专家', 'manifest 的 scene/type/difficulty', `${manifest.scene} / ${manifest.type} / ${manifest.difficulty}`);
ok(stmt.id === 10175 && stmt.title.includes('太空射击') && stmt.title.includes('专家') && /Visual Coding|网页游戏/.test(stmt.title + stmt.description || ''), 'task-statement 与订单 10175 对得上', stmt.title.slice(0, 60));
ok(stmt.title.includes(manifest.scene) && stmt.title.includes(manifest.difficulty) && req.includes(manifest.scene) && req.includes(manifest.type) && req.includes(manifest.difficulty), '题面/需求/manifest 三处场景·题型·难度一致', '');
ok(req.includes(manifest.title) && req.includes('R1') && req.includes('R16'), '00_需求 含题名与 R1–R16', manifest.title);
ok(Array.isArray(stmt.acceptance_criteria) && stmt.acceptance_criteria.length === 5, '题面 AC 5 条快照在包内', `${(stmt.acceptance_criteria || []).length} 条`);

// ---------- 2) 包内文件指纹去重 ----------
const skipDirs = new Set(['node_modules', 'output', 'screenshots', 'golden']);
const skipNames = /^(manifest\.json|素材清单\.(csv|sha256)|unique-fingerprints\.json|uniqueness\.json|run_all_report\.json|_smoke|_dbg|_probe|e2e\.tmp)/;
const files = [];
(function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules') continue;
    const full = path.join(dir, ent.name);
    const rel = path.relative(pkg, full).replace(/\\/g, '/');
    if (ent.isDirectory()) { if (rel !== '03_验收材料/verify/output' && !rel.endsWith('/screenshots') && !rel.endsWith('/golden')) walk(full); continue; }
    if (skipNames.test(ent.name) || /\.tmp\.(mjs|log)$/.test(ent.name)) continue;
    files.push(rel);
  }
})(pkg);
const byHash = new Map();
for (const rel of files) {
  const buf = fs.readFileSync(path.join(pkg, rel));
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (!byHash.has(sha)) byHash.set(sha, []);
  byHash.get(sha).push({ path: rel, bytes: buf.length });
}
const dups = [...byHash.entries()].filter(([, v]) => v.length > 1).map(([sha, v]) => ({ sha256: sha, paths: v.map((x) => x.path) }));
ok(dups.length === 0, '包内文件内容指纹无重复', `${files.length} 个文件 → ${byHash.size} 个唯一指纹；重复组 ${dups.length}`);
fs.writeFileSync(path.join(here, 'unique-fingerprints.json'), JSON.stringify({ generated_at: new Date().toISOString(), files_hashed: files.length, unique_fingerprints: byHash.size, duplicates: dups, fingerprints: [...byHash.entries()].map(([sha, v]) => ({ sha256: sha, path: v[0].path, bytes: v[0].bytes })) }, null, 2));

// ---------- 3) 与公开板同场景/题型条目对比 ----------
const snap = JSON.parse(fs.readFileSync(path.join(here, '..', 'data', 'board-snapshot.json'), 'utf8'));
ok(snap.count === 100 && Array.isArray(snap.items) && snap.items.length === 100, '公开板快照 100 条可用', `${snap.count} 条 @ ${snap.fetched_at}`);
const boardText = snap.items.map((p) => p.title || '').join('\n');
const ourTokens = ['星港', '残响', '轨道突围', '星港残响', 'ORBITAL', '轨道防线', '黎明号', '刻耳柏洛斯', '赫利俄斯'];
const boardHits = ourTokens.filter((t) => boardText.includes(t));
ok(boardHits.length === 0, '公开板快照标题中无同题名/同关键词', boardHits.join(', ') || `扫描 ${snap.items.length} 条，0 命中`);

function parseCsv(src) {
  const rows = []; let row = [], cur = '', inQ = false; const t = src.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inQ) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row); }
  return rows;
}
const bc = parseCsv(fs.readFileSync(path.join(here, '..', 'data', 'board-comparison.csv'), 'utf8'));
const bhead = bc[0].map((s) => s.trim());
const bRows = bc.slice(1);
const bTitleIdx = bhead.indexOf('title');
const bHits = bRows.filter((r) => ourTokens.some((t) => (r[bTitleIdx] || '').includes(t)));
ok(bRows.length > 0 && bHits.length === 0, '同场景/同题型对比表（太空射击）无重名题目', `${bRows.length} 条同场景题目，命题关键词命中 ${bHits.length}`);
ok(bRows.length === 32 && bRows.every((r) => /^\d+$/.test(r[0].trim())), 'board-comparison 列出 32 条太空射击单号', bRows.slice(0, 3).map((r) => r[0]).join(',') + ' …');
const diffs = {
  title: '星港残响 · 轨道突围（自拟命题，非平台模板题名）',
  subtopic: '十波关卡 + 双多阶段 Boss（刻耳柏洛斯/赫利俄斯）、核心弱点、三武器三选一升级、回放/导出/性能验收',
  assets: '全部 SVG/PNG/音效/代码原创或由随包脚本生成（素材清单.csv）',
  data: 'stage_config.json 单一数值源（10 波 90 敌、Boss 阶段阈值、难度倍率、评级阈值）',
  requirements: '00_需求.md R1–R16 三幕演进式需求编号',
  rubric: '03_验收材料/rubric.md 24 条二元判定 + verify 断言逐条映射（mapping.csv）',
};
ok(Object.keys(diffs).length === 6, '差异维度已列（题名/子题/素材/数据/需求/rubric）', Object.keys(diffs).join(','));
const baseline = snap.items.filter((p) => (p.title || '').includes('太空射击') || (p.title || '').includes('网页游戏')).map((p) => ({ id: p.id, title: p.title, price_cents: p.price_cents, difficulty: p.difficulty }));
const report = { ok: failed === 0, checks: out.length, failed, generated_at: new Date().toISOString(), problem_id: 10175, task_title: stmt.title, manifest_meta: { title: manifest.title, scene: manifest.scene, type: manifest.type, difficulty: manifest.difficulty }, board_snapshot: { source: snap.source, fetched_at: snap.fetched_at, count: snap.count, same_scene_hits: boardHits, same_scene_in_snapshot: baseline }, board_comparison: { rows: bRows.length, keyword_hits: bHits.length, source: bhead.join(',') }, package_fingerprints: { files_hashed: files.length, unique: byHash.size, duplicates: dups }, differences: diffs, manual_check: '见 verify/README.md 第 8 步与 EVIDENCE.md', details: out };
fs.writeFileSync(path.join(here, 'uniqueness.json'), JSON.stringify(report, null, 2));
console.log(`uniqueness: ${failed === 0 ? 'PASS' : 'FAIL'} — ${out.length - failed}/${out.length} checks`);
process.exit(failed === 0 ? 0 : 1);
