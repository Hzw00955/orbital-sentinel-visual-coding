// 星港残响 · 轨道突围 — 验收脚本公共库（Node 20+，零第三方依赖，仅 import 标准库；Playwright 仅 e2e/视觉脚本用）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ACC = path.resolve(HERE, '..');
export const PKG = path.resolve(ACC, '..');
export const REF = path.join(PKG, '02_参考成品');
export const MAT = path.join(PKG, '01_输入素材');
export const DATA = path.join(MAT, 'data');

export function loadSG() {
  if (globalThis.SG && globalThis.SG.Game) return globalThis.SG;
  const files = ['prng.js', 'config.js', 'entities.js', 'waves.js', 'ai.js', 'replay.js', 'storage.js', 'game.js'];
  for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(REF, 'src', f), 'utf8'), { filename: f });
  return globalThis.SG;
}

export function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(PKG, rel), 'utf8')); }
export function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
export function fileSha(rel) { return sha256(fs.readFileSync(path.join(PKG, rel))); }

export function parseCsv(text) {
  const src = String(text).replace(/^\uFEFF/, '');
  const rows = []; let row = [], cur = '', inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); cur = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else if (ch !== '\r') cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); if (row.some((x) => x.trim() !== '')) rows.push(row); }
  return rows;
}

export function makeReporter(name) {
  const state = { name, passed: 0, failed: 0, failures: [] };
  function check(cond, msg, detail) {
    if (cond) { state.passed++; }
    else {
      state.failed++;
      const line = msg + (detail !== undefined ? ' :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : '');
      state.failures.push(line);
      console.error('  [FAIL] ' + line);
    }
  }
  function eq(actual, expected, msg) { check(Object.is(actual, expected) || JSON.stringify(actual) === JSON.stringify(expected), msg, { actual, expected }); }
  function done() {
    const ok = state.failed === 0;
    console.log(`${name}: ${ok ? 'PASS' : 'FAIL'} (${state.passed} passed, ${state.failed} failed)`);
    if (!ok) process.exitCode = 1;
    return ok;
  }
  return { check, eq, done, state };
}
