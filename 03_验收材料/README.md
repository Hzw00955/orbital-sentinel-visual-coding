# 03 验收材料（README.md）

本题包的验收部分：**rubric（视觉 V / 功能 F / 定量 Q）+ 可执行验收脚本 + 数据快照 + 映射表**。全部条目均为"是/否"二元判定；逐条通过条件见 `rubric.md`。

## 目录

```
03_验收材料/
├─ rubric.md              24 条二元判定（V1–V5、F1–F12、Q1–Q7）+ 与 AC1–AC5 对应
├─ package.json / package-lock.json   devDeps：playwright
├─ data/
│  ├─ task-statement.json 订单 10175 题面快照（AC 5 条、预算、截止时间）
│  ├─ board-snapshot.json 公开板 100 条快照（2026-12-28）
│  └─ board-comparison.csv 同场景「太空射击」32 条对比（10150–10181）
└─ verify/
   ├─ README.md           复现步骤与各脚本清单
   ├─ lib.mjs             共用工具（加载 src、Playwright 路径、断言计数、写报告）
   ├─ unit.test.mjs       16 组 / 155 断言
   ├─ replay.mjs          26 断言（三难度基线 + 回放）
   ├─ perf.mjs            13 断言（soak + 浏览器帧时）
   ├─ e2e.spec.mjs        13 条 Playwright 端到端
   ├─ visual-diff.mjs     9 断言（3 关键帧像素差）
   ├─ mapping.mjs         需求↔rubric↔脚本 映射
   ├─ uniqueness.mjs      AC5：一致/去重/公开板对比
   ├─ check-hashes.mjs    素材清单 csv + sha256 核验
   ├─ run-all.mjs         一键全跑
   ├─ mapping.csv         R1–R16 ↔ rubric ↔ 文件/命令/断言
   ├─ golden/kf{0,600,1800}.png   视觉 golden 关键帧
   ├─ screenshots/        e2e 与 visual-diff 截图（运行后生成）
   ├─ output/             导出的战绩卡 PNG / 历史 CSV / 回放 JSON（运行后生成）
   └─ *_report.json / performance.json / uniqueness.json 等（运行后生成）
```

## 怎么跑

```powershell
cd 03_验收材料
npm ci
npx playwright install chromium
node verify/run-all.mjs     # 或逐个跑，见 verify/README.md
```

预期：8 个套件全部 PASS，`verify/run_all_report.json` 的 `ok=true`。实测结果与原始输出见根目录 `EVIDENCE.md`。

## 判定口径摘要

- **视觉 V1–V5**：主题画面原创可辨；seed=42 第 0/600/1800 帧与 golden 差异 ≤1.5% 且 1280×720；敌我辨识 + 色弱/高对比；HUD/面板层级 + 窄屏断点；动效与减弱闪光开关。
- **功能 F1–F12**：操作完整；冲刺/爆破弹；暂停/说明/静音/高对比；难度+种子持久化；十波通关基线（12010 帧 / 120314 分 / S）；结果/战绩/最高分刷新保持；三项导出（PNG 1200×675、CSV UTF-8 BOM 9 列、回放 JSON 字段）；回放导入 hashMatch=true；升级三选一与满级/满血规则；敌机/Boss/波表 90 敌；无障碍与自动射击；`sg10175_` 存档与历史表。
- **定量 Q1–Q7**：console/page error=0 且外部资源 0；确定性哈希 `ff0d623f`；三难度基线；soak 39834 帧对象池不越界 + avg ≈0.1 ms/帧（多次实跑 0.099–0.124 ms） ≤8 ms；关键帧 diff 0.0000%；全部套件全绿；配置/素材/清单一致。
