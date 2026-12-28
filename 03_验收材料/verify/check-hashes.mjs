// check-hashes.mjs — 校验 素材清单.csv 与 素材清单.sha256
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
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const CSV = path.join(pkg, '素材清单.csv');
const SHA = path.join(pkg, '素材清单.sha256');
ok(fs.existsSync(CSV), '素材清单.csv 存在', '');
ok(fs.existsSync(SHA), '素材清单.sha256 存在', '');
if (!fs.existsSync(CSV) || !fs.existsSync(SHA)) {
  fs.writeFileSync(path.join(here, 'hash_report.json'), JSON.stringify({ ok: false, details: out }, null, 2));
  process.exit(1);
}
const table = parseCsv(fs.readFileSync(CSV, 'utf8'));
const header = table[0].map((s) => s.trim());
const iPath = header.indexOf('path'), iBytes = header.indexOf('bytes'), iSha = header.indexOf('sha256'), iSrc = header.indexOf('source'), iLic = header.indexOf('license');
ok(iPath >= 0 && iBytes >= 0 && iSha >= 0 && iSrc >= 0 && iLic >= 0, '素材清单.csv 表头包含 path/bytes/sha256/source/license', header.join(','));
const problems = [];
let checked = 0, totalBytes = 0;
const listed = new Set();
for (let n = 1; n < table.length; n++) {
  const cols = table[n];
  const rel = (cols[iPath] || '').trim(), bytes = Number(cols[iBytes]), s = (cols[iSha] || '').trim();
  listed.add(rel);
  const full = path.join(pkg, rel);
  if (!fs.existsSync(full)) { problems.push(`missing: ${rel}`); continue; }
  const buf = fs.readFileSync(full);
  if (buf.length !== bytes) problems.push(`bytes: ${rel} 期望 ${bytes} 实得 ${buf.length}`);
  if (sha(buf) !== s) problems.push(`sha: ${rel}`);
  if (!cols[iSrc].trim() || !cols[iLic].trim()) problems.push(`source/license 为空: ${rel}`);
  totalBytes += buf.length; checked++;
}
ok(problems.length === 0, `素材清单.csv 逐条核验（存在/字节/sha256/来源/授权）`, `${checked} 条，共 ${totalBytes} 字节；问题 ${problems.length}`);
if (problems.length) console.log(problems.slice(0, 10).join('\n  '));

const lines = fs.readFileSync(SHA, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
let shaOk = 0; const shaProblems = [];
for (const line of lines) {
  const m = line.match(/^([0-9a-f]{64})\s+\*?(.+)$/);
  if (!m) { shaProblems.push('格式: ' + line.slice(0, 60)); continue; }
  const full = path.join(pkg, m[2].trim());
  if (!fs.existsSync(full)) { shaProblems.push('缺文件: ' + m[2]); continue; }
  if (sha(fs.readFileSync(full)) !== m[1]) { shaProblems.push('sha不符: ' + m[2]); continue; }
  shaOk++;
}
ok(shaProblems.length === 0 && shaOk === lines.length && shaOk > 0, '素材清单.sha256 逐条核验（sha256sum -c 等价）', `${shaOk}/${lines.length} 通过`);
ok(shaOk === checked, '素材清单.csv 与 素材清单.sha256 条目数一致', `${checked} vs ${shaOk}`);
const report = { ok: failed === 0, checks: out.length, failed, entries: checked, total_bytes: totalBytes, generated_at: new Date().toISOString(), details: out };
fs.writeFileSync(path.join(here, 'hash_report.json'), JSON.stringify(report, null, 2));
console.log(`check-hashes: ${failed === 0 ? 'PASS' : 'FAIL'} — ${out.length - failed}/${out.length} checks`);
process.exit(failed === 0 ? 0 : 1);
