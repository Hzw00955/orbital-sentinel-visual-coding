// mapping.mjs — 需求 ↔ rubric ↔ 验收脚本 的行级映射校验
import fs from 'node:fs';
import path from 'node:path';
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

// 1) 需求文件：R1–R16 全部在表中
const req = fs.readFileSync(path.join(pkg, '00_需求.md'), 'utf8');
const reqIds = [...new Set((req.match(/^\|\s*R(\d+)\s*\|/gm) || []).map((s) => 'R' + s.match(/R(\d+)/)[1]))];
ok(reqIds.length === 16 && [...Array(16)].every((_, i) => reqIds.includes('R' + (i + 1))), 'R1–R16 需求全部存在', `${reqIds.length} 条`);
ok(['AC1', 'AC2', 'AC3', 'AC4', 'AC5'].every((a) => req.includes(a)), '00_需求.md 含 AC1–AC5 验收对照', '');

// 2) rubric：V1–V5、F1–F12、Q1–Q7 共 24 条，每条都有"是/否"列与取值
const rubric = fs.readFileSync(path.join(pkg, '03_验收材料', 'rubric.md'), 'utf8');
const rubRows = rubric.split(/\r?\n/).filter((l) => /^\|\s*(V|F|Q)\d+\s*\|/.test(l));
const rubIds = rubRows.map((l) => l.match(/^\|\s*((?:V|F|Q)\d+)\s*\|/)[1]);
const expected = [...Array.from({ length: 5 }, (_, i) => 'V' + (i + 1)), ...Array.from({ length: 12 }, (_, i) => 'F' + (i + 1)), ...Array.from({ length: 7 }, (_, i) => 'Q' + (i + 1))];
ok(rubRows.length === 24 && expected.every((x) => rubIds.includes(x)), 'rubric 共 24 条（V1–V5、F1–F12、Q1–Q7）', `${rubRows.length} 条`);
const badRows = rubRows.filter((l) => {
  const cols = l.split('|').map((s) => s.trim());
  // cols: '', id, 检查项, 是, 否, 验证方式, ''
  return cols.length < 7 || !cols[3] || !cols[4] || !/否|不通过|不符|失败|缺失/.test(cols[4]);
});
ok(badRows.length === 0, 'rubric 每条均有"是/否"二元判定条件', `缺列 ${badRows.length}`);

// 3) mapping.csv：R1–R16 有行、rubric_ids 存在且 24 条全覆盖、files 均存在
function parseCsv(src) {
  const rows = []; let row = [], cur = '', inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) { if (ch === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row); }
  return rows;
}
const table = parseCsv(fs.readFileSync(path.join(here, 'mapping.csv'), 'utf8'));
const header = table[0].map((s) => s.trim());
const iReq = header.indexOf('requirement'), iRub = header.indexOf('rubric_ids'), iFiles = header.indexOf('files'), iCmd = header.indexOf('verify_cmd'), iAssert = header.indexOf('assertion');
ok(iReq >= 0 && iRub >= 0 && iFiles >= 0 && iCmd >= 0 && iAssert >= 0, 'mapping.csv 表头完整', header.join(','));
const mapRows = table.slice(1);
const mapReq = mapRows.map((r) => (r[iReq] || '').trim());
ok(mapReq.length === 16 && [...Array(16)].every((_, i) => mapReq.includes('R' + (i + 1))), 'mapping.csv 覆盖 R1–R16', `${mapReq.length} 行`);
const covered = new Set();
const missingFiles = [];
for (const r of mapRows) for (const id of (r[iRub] || '').split(';').map((s) => s.trim()).filter(Boolean)) covered.add(id);
for (const r of mapRows) for (const f of (r[iFiles] || '').split(';').map((s) => s.trim()).filter(Boolean)) {
  const rel = f.replace(/^03_验收材料\/verify\//, '').replace(/^verify\//, '');
  const cand = [path.join(pkg, f), path.join(here, f), path.join(pkg, f.replace(/^.*?verify\//, 'verify/'))];
  const found = cand.some((p) => fs.existsSync(p)) || fs.existsSync(path.join(pkg, f.replace(/^03_验收材料\//, ''))) || (f.startsWith('02_参考成品/') && fs.existsSync(path.join(pkg, '02_参考成品', 'index.html')));
  if (!found) missingFiles.push(f);
}
const uncovered = expected.filter((x) => !covered.has(x));
const unknown = [...covered].filter((x) => !expected.includes(x));
ok(uncovered.length === 0, 'rubric 24 条全部被需求映射覆盖', uncovered.length ? '未覆盖: ' + uncovered.join(',') : `覆盖 ${covered.size} 条`);
ok(unknown.length === 0, 'mapping.csv 中的 rubric 编号均有效', unknown.join(','));
ok(missingFiles.length === 0, 'mapping.csv 引用的文件全部存在', missingFiles.join(', '));

// 4) 四部分齐全 + 交付文件存在
const must = ['00_需求.md', '01_输入素材', '01_输入素材/data/stage_config.json', '02_参考成品/index.html', '02_参考成品/src/game.js', '03_验收材料/rubric.md', '03_验收材料/verify/mapping.mjs', '03_验收材料/verify/e2e.spec.mjs', '03_验收材料/verify/visual-diff.mjs', '03_验收材料/verify/replay.mjs', '03_验收材料/verify/perf.mjs', '03_验收材料/verify/unit.test.mjs', '03_验收材料/verify/uniqueness.mjs', '03_验收材料/verify/check-hashes.mjs', '03_验收材料/data/board-comparison.csv', '03_验收材料/data/task-statement.json', '03_验收材料/data/board-snapshot.json', 'README.md', 'EVIDENCE.md', 'LICENSE.txt', 'manifest.json', '素材清单.csv', '素材清单.sha256'];
const missing = must.filter((f) => !fs.existsSync(path.join(pkg, f)));
ok(missing.length === 0, '四部分 + 验收交付文件齐全', missing.length ? '缺: ' + missing.join(', ') : `${must.length} 项均在`);

// 5) 每个 verify_cmd 指向的脚本存在
const cmdScripts = [...new Set(mapRows.flatMap((r) => (r[iCmd] || '').split(';').map((s) => s.trim()).map((s) => (s.match(/node\s+(verify\/[^\s]+)/) || [])[1]).filter(Boolean)))];
const missingScripts = cmdScripts.filter((s) => !fs.existsSync(path.join(here, s.replace(/^verify\//, ''))));
ok(missingScripts.length === 0, 'mapping.csv 的 verify_cmd 脚本全部存在', missingScripts.join(', ') || cmdScripts.join(', '));

const report = { ok: failed === 0, checks: out.length, failed, requirement_count: reqIds.length, rubric_count: rubRows.length, mapping_rows: mapRows.length, covered_rubric: covered.size, generated_at: new Date().toISOString(), details: out };
fs.writeFileSync(path.join(here, 'mapping_report.json'), JSON.stringify(report, null, 2));
console.log(`mapping: ${failed === 0 ? 'PASS' : 'FAIL'} — ${out.length - failed}/${out.length} checks`);
process.exit(failed === 0 ? 0 : 1);
