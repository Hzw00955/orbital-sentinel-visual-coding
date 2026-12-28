// run-all.mjs — 一键顺序运行全部验收脚本，写 run_all_report.json
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const steps = [
  ['unit.test.mjs', 'unit.test.mjs'],
  ['replay.mjs', 'replay.mjs'],
  ['perf.mjs', 'perf.mjs'],
  ['e2e.spec.mjs', 'e2e.spec.mjs'],
  ['visual-diff.mjs', 'visual-diff.mjs'],
  ['mapping.mjs', 'mapping.mjs'],
  ['uniqueness.mjs', 'uniqueness.mjs'],
  ['check-hashes.mjs', 'check-hashes.mjs'],
];
const results = [];
let failed = 0;
const t0 = Date.now();
for (const [label, file] of steps) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [path.join(here, file)], { cwd: here, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 900000 });
  const stdout = (r.stdout || '').trimEnd();
  const stderr = (r.stderr || '').trimEnd();
  const tail = (stdout + (stderr ? '\n[stderr]\n' + stderr : '')).split(/\r?\n/).slice(-6).join('\n');
  const pass = r.status === 0;
  if (!pass) failed++;
  results.push({ step: label, ok: pass, exit: r.status, ms: Date.now() - t, tail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}  (${((Date.now() - t) / 1000).toFixed(1)}s)  ${tail.split('\n').slice(-1)[0] || ''}`);
}
const report = { ok: failed === 0, steps: results.length, failed, total_ms: Date.now() - t0, finished_at: new Date().toISOString(), results };
fs.writeFileSync(path.join(here, 'run_all_report.json'), JSON.stringify(report, null, 2));
console.log(`run-all: ${failed === 0 ? 'ALL PASS' : failed + ' FAILED'} — ${results.length - failed}/${results.length} steps, ${(report.total_ms / 1000).toFixed(1)}s`);
process.exit(failed === 0 ? 0 : 1);
