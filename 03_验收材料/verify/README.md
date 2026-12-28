# verify/ 验收脚本说明（README.md）

前置：Node ≥ 22（本包用 24.9 验证）；在 `03_验收材料/` 下执行 `npm ci` 与 `npx playwright install chromium`（一次即可；脚本用 Playwright 的无头 Chromium 跑 e2e/visual-diff）。各脚本均独立可跑，退出码 0 为 PASS；`run-all.mjs` 顺序执行全部。

| 顺序 | 脚本 | 检查什么 | 产物 |
| --- | --- | --- | --- |
| 1 | `unit.test.mjs` | 16 组 / 155 断言：RNG 向量、计分/连击/清场/评级/时间格式/CSV、冲刺与无敌帧边界、波表与 90 敌、Boss 数值、升级三选一、config 校验、三难度基线 | （stdout）unit 结果 |
| 2 | `replay.mjs` | 26 断言：三难度 autoPlay 基线（帧数/得分/评级/哈希）、内置 demo 回放、现场 bot 录制回放、二次重放末帧哈希一致 | `replay_report.json` |
| 3 | `perf.mjs` | 13 断言：Node soak（39834 帧、覆盖三难度）对象池 ≤ 上限且不增长；headless Chromium 3600 帧逻辑 avg≤8ms（记录 p99/maxMs）；首帧预算记录 | `performance.json` |
| 4 | `e2e.spec.mjs` | 13 条端到端（Playwright）：T1 加载/零外部请求/T2 标题 UI/T3 开局/T4 方向键+空格射击/T5 冲刺+炸弹/T6 暂停/T7 说明/T8 M/F/T 切换/T9 难度+种子持久化/T10 自动通关+结算+历史+最高分+刷新保持/T11 三项导出（PNG 1200×675、CSV 9 列 BOM、回放 JSON 字段）/T12 导入回放 hashMatch=true/T13 375px 无横向溢出 | `report.json`、`screenshots/01…*.png`、`output/export_*` |
| 5 | `visual-diff.mjs` | 9 断言：seed 42 标准第 0/600/1800 帧离屏 Canvas 重渲染 vs `golden/kf*.png`，像素差 ≤1.5%、1280×720、tick 对齐；`--update` 重新生成 golden | `visual_report.json`、`golden/`、`screenshots/_vd_*.png` |
| 6 | `mapping.mjs` | 需求 R1–R16 ↔ rubric 24 条 ↔ 脚本/文件/断言 的行级映射；四部分与交付文件齐全 | `mapping_report.json` |
| 7 | `uniqueness.mjs` | AC5：manifest/需求/题面三处 scene·type·difficulty 一致；包内文件 sha256 指纹去重；公开板 100 条与同场景 32 条对比无同题名/关键词；结构化差异说明 | `uniqueness.json`、`unique-fingerprints.json` |
| 8 | `check-hashes.mjs` | `素材清单.csv` 每行（存在/字节/sha256/来源/授权）与 `素材清单.sha256`（sha256sum -c 等价），条目数一致 | `hash_report.json` |
| — | `run-all.mjs` | 依次运行以上 8 个，汇总退出码与耗时 | `run_all_report.json` |

## 复现步骤（也收录于 EVIDENCE.md）

1. 打开参考成品：`python -m http.server 4173 -d 02_参考成品` → 浏览器访问 `http://127.0.0.1:4173/`（或直接打开 `index.html`）；按 `Enter` 开始，WASD/方向键移动，空格/J 射击，Shift/K 冲刺，X/L 爆破弹，P/Esc 暂停，H 说明，M 静音，F 强对比，T 自动射击，1/2/3 选择升级，R 重开。
2. `cd 03_验收材料 && npm ci && npx playwright install chromium`。
3. `node verify/unit.test.mjs` → PASS 16/16（155 断言）。
4. `node verify/replay.mjs` → PASS 26/26。
5. `node verify/perf.mjs` → PASS 13/13。
6. `node verify/e2e.spec.mjs` → 13 passed（约 2–4 分钟）。
7. `node verify/visual-diff.mjs` → PASS 9/9（三帧 diff 0.0000%）。
8. `node verify/mapping.mjs && node verify/uniqueness.mjs && node verify/check-hashes.mjs` → 各自 PASS。
9. `node verify/run-all.mjs` → `ALL PASS`（8/8），`run_all_report.json`。
10. **人工复核（唯一性，第 8 步的平台侧检索）**：在 ClawHunt 公开板（https://clawhunt.store/marketplace 或搜索）分别检索关键词 `星港残响`、`轨道突围`、`太空射击`，确认：
    - 检索结果中没有与《星港残响 · 轨道突围》同题名或同命题的题目（本题包关键词为自拟命题，与同场景 32 条模板单"命题/素材/数据/要求编号/rubric"均不同）；
    - 同场景"太空射击"的既有条目均为平台模板单（10150–10181，见 `data/board-comparison.csv`），命题均为占位/代发描述，与本题包的十波双 Boss + 回放/导出/性能验收组合不同；
    - 把检索关键词、日期、结果条数与截图/链接记入 `EVIDENCE.md`（本包于 2026-12-28 复核；见 EVIDENCE.md 第 8 节）。

## 说明

- 所有脚本只用 Node 内置模块 + Playwright；脚本读写均在包内（`verify/` 与 `verify/output/`、`verify/screenshots/`）。
- 若把包复制到其他机器，路径全部相对脚本解析，无需改路径；golden/基线属于题包的一部分，请勿随意改。
- 外部依赖：仅 `npm ci` 的 devDependencies（playwright）；参考成品本身运行时零依赖、零外部请求。
