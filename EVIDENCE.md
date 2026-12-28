# EVIDENCE.md — 验收证据（实际命令与原始输出摘要）

环境：Windows 11（OseasyVM），Node v24.9.0，npm 11.6.2，Playwright Chromium 161.0.8219.4（无头），PowerShell 7；工作目录 `ch_10175_pkg/`。最终全量验收时间：2026-12-28 22:10（Asia/Shanghai / UTC 14:10）。以下输出摘要均可在 `03_验收材料/verify/` 的机器可读报告中复核（`run_all_report.json`、`report.json`、`replay_report.json`、`performance.json`、`visual_report.json`、`mapping_report.json`、`uniqueness.json`、`hash_report.json`）。

## 1. 套件汇总

```text
$ node verify/run-all.mjs
PASS  unit.test.mjs  (0.3s)  units: 16/16 tests passed, 155 assertions, 0 failed
PASS  replay.mjs     (1.7s)  replay: PASS (26 passed, 0 failed)
PASS  perf.mjs       (5.7s)  perf: PASS (13 passed, 0 failed)
PASS  e2e.spec.mjs   (144.6s) e2e: 13 passed, 0 failed; consoleErrors=0; pageErrors=0
PASS  visual-diff.mjs (5.7s) visual-diff: PASS — 9/9 checks
PASS  mapping.mjs    (0.3s)  mapping: PASS — 11/11 checks
PASS  uniqueness.mjs (0.4s)  uniqueness: PASS — 11/11 checks
PASS  check-hashes.mjs (0.4s) check-hashes: PASS — 6/6 checks
run-all: ALL PASS — 8/8 steps, 159.2s
```

`run_all_report.json`：`ok=true, steps=8, failed=0, total_ms=159154, finished_at=2026-12-28T14:10:14.849Z`。

## 2. 分节原始输出

### 2.1 unit.test.mjs（纯函数 / 规则 / 数据，node，无浏览器）

```text
[OK] T1  mulberry32 固定种子向量与确定性
[OK] T2  FNV-1a 32-bit 哈希向量
[OK] T3  clamp 与 circleHit 边界
[OK] T4  scoreForKill 连击倍率与取整
[OK] T5  nextCombo 连击窗口与上限
[OK] T6  clearBonus 通关奖励公式
[OK] T7  rankOf 评级阈值
[OK] T8  formatTime 与 accuracyOf
[OK] T9  csvEscape 与 buildCsv（BOM/表头/转义）
[OK] T10 normalizeSeed 规范化
[OK] T11 weaponMaxLevel 与 weaponLabel
[OK] T12 validateStageConfig 合法通过、破坏能报错
[OK] T13 Entities.buildVolley 弹道生成
[OK] T14 Waves.buildQueue / totalEnemies / isBossWave
[OK] T15 Waves.upgradeOffers 三选一
[OK] T16 Replay 位掩码往返
units: 16/16 tests passed, 155 assertions, 0 failed
```

### 2.2 replay.mjs（确定性 / 回放，Playwright Chromium 无头）

```text
replay: PASS (26 passed, 0 failed)
```

`replay_report.json`（checkedAt 2026-12-28T14:11:45.286Z，单跑）：`demo={file:"01_输入素材/data/demo_replay.json", frames:12010, masks:12010, picks:9, stateHash:"ff0d623f", replayHash:"ff0d623f", hashMatch:true, score:120314, rank:"S"}`；`live={seed:42, difficulty:"standard", frames:12010, stateHash:"ff0d623f", replayHash:"ff0d623f", hashMatch:true, score:120314, rank:"S", picks:[1,1,1,0,0,0,0,0,0]}`。基线见 `01_输入素材/data/expected_game_runs.json`：新兵 10471 帧 / 97264 / A / 85e0da5e；标准 12010 帧 / 120314 / S / ff0d623f；老兵 14313 帧 / 183128 / S / 729c5811（seed 42）。

### 2.3 perf.mjs（性能与对象池，node + 浏览器）

```text
perf: PASS (13 passed, 0 failed)
```

`performance.json`：`node={soakFrames:39834(≥36000), runs:3, totalMs:1851.4, avgMsPerFrame:0.0465, p50:0.0228, p99:19.8162, perRun:[12010帧/1093.3ms/120314分, 15157帧/492.8ms/185731分, 12667帧/265.3ms/121297分], maxObj:{playerBullets:32, enemyBullets:130, particles:160, drops:8, enemies:8}}`；`browser={frames:3600, avgMs:0.0874, p99:1.3, maxMs:18.1, maxEnemyBullets:53, phase:"playing"}`。

### 2.4 e2e.spec.mjs（端到端，Playwright Chromium，13 项）

```text
[OK] T1  页面加载就绪、零运行时外部资源、无报错
[OK] T2  标题页控件默认值（难度/种子/选项/音效）
[OK] T3  Enter 开始一局，HUD 显示并推进
[OK] T4  键盘 WASD/方向键移动与空格射击
[OK] T5  冲刺消耗充能、X 炸弹清零敌弹
[OK] T6  P 暂停（tick 停增）与恢复
[OK] T7  H 打开说明（暂停），Esc 关闭回到暂停面板，再 P 恢复
[OK] T8  M 静音、F 高对比、T 自动射击开关并落盘设置
[OK] T9  难度与种子选择生效并持久化
[OK] T10 autoPlay 标准难度 seed=42：结果页、战绩表、最高分、刷新后持久化
[OK] T11 导出战绩卡 PNG（1200×675）、本机战绩 CSV（BOM/9列）、本局回放 JSON
[OK] T12 导入回放 JSON 并 8× 速重放：末帧哈希一致（回放不写存档）
[OK] T13 375×812 窄屏：无横向溢出，开局后触屏摇杆与 3 个按钮可见可用；截图 screenshots/08_mobile_375.png
e2e: 13 passed, 0 failed; consoleErrors=0; pageErrors=0
```

`report.json`：`checkedAt=2026-12-28T14:10:07.791Z, passed=13, failed=0, browser=Chromium 161.0.8219.4`；`screenshots/` 下 8 张截图（标题、游玩、升级、暂停、Boss、胜利、失败、窄屏 375）。

### 2.5 visual-diff.mjs（关键帧像素对比，seed 42 标准，1280×720）

```text
[OK] frame 0    状态对齐 tick=0    wave=1 score=0     哈希 e1a91a9b
[OK] frame 0    尺寸 1280×720
[OK] frame 0    像素差异 ≤1.5%  diff=0/921600 ratioPct=0
[OK] frame 600  状态对齐 tick=600  wave=1 score=1500  哈希 593bc128
[OK] frame 600  尺寸 1280×720
[OK] frame 600  像素差异 ≤1.5%  diff=0/921600 ratioPct=0
[OK] frame 1800 状态对齐 tick=1800 wave=4 score=34974 哈希 623b1eca
[OK] frame 1800 尺寸 1280×720
[OK] frame 1800 像素差异 ≤1.5%  diff=0/921600 ratioPct=0
visual-diff: PASS — 9/9 checks
```

`visual_report.json`（checkedAt 2026-12-28T14:10:13.376Z）：thresholdPct=1.5，tolPerChannel=12；golden 为 `verify/golden/kf0.png`（725333 字节）、`kf600.png`（748524 字节）、`kf1800.png`（768920 字节），由 `node verify/visual-diff.mjs --update` 生成。

### 2.6 mapping / uniqueness / check-hashes

```text
$ node verify/mapping.mjs
mapping: PASS — 11/11 checks
```

mapping_report.json：requirement_count=16、rubric_count=24、mapping_rows=16、covered_rubric=24、failed=0；检查项含：R1–R16 需求全部存在；00_需求.md 含 AC1–AC5 验收对照；rubric 共 24 条（V1–V5、F1–F12、Q1–Q7）；rubric 每条均有"是/否"二元判定条件；mapping.csv 表头完整；覆盖 R1–R16；rubric 24 条全部被需求映射覆盖；rubric 编号均有效；引用文件全部存在；四部分 + 验收交付文件齐全（23 项均在）；verify_cmd 脚本全部存在（e2e/unit/replay/visual-diff/perf/check-hashes/uniqueness）。generated_at=2026-12-28T14:10:13.955Z。

```text
$ node verify/uniqueness.mjs
uniqueness: PASS — 11/11 checks
```

uniqueness.json：problem_id=10175；task_title 与订单一致；manifest {title:"星港残响 · 轨道突围", scene:"太空射击", type:"网页游戏", difficulty:"专家"}；board_snapshot fetched_at 2026-12-28T13:40:11.518Z count=100、same_scene_in_snapshot 含 10174/10182、same_scene_hits=[]；board_comparison rows=32、keyword_hits=0；package_fingerprints files_hashed=71、unique=71、duplicates=[]；details 11 项全 true（manifest 三字段、task-statement 与 10175 对得上、题面/需求/manifest 三处一致、含题名与 R1–R16、题面 AC 5 条快照、包内指纹无重复等）；manual_check 指向 verify/README.md 第 8 步与 EVIDENCE.md；generated_at=2026-12-28T14:10:14.367Z。

```text
$ node verify/check-hashes.mjs
check-hashes: PASS — 6/6 checks
```

hash_report.json：entries=67、total_bytes=4,965,920、failed=0（素材清单.csv 存在；素材清单.sha256 存在；表头含 path/bytes/sha256/source/license；逐条核验 67 条、问题 0；sha256 67/67 通过；条目数 67 vs 67）；generated_at=2026-12-28T14:10:14.826Z。

### 2.7 run-all.mjs

见 §1；`run-all.mjs` 逐项以子进程串行执行（设置 `PKG_ROOT`），任何一步非 0 退出则整体失败；最终 `ALL PASS — 8/8`。

## 3. 复现步骤（与 README / 03_验收材料/README 同步）

```powershell
# ① 启动参考成品（零依赖，无需构建）
python -m http.server 4173 -d 02_参考成品        # 打开 http://localhost:4173/index.html，Enter 开始

# ② 安装验收依赖（首次）
cd 03_验收材料
npm ci
npx playwright install chromium                  # 本机已装可跳过

# ③ 逐项或总控
node verify/unit.test.mjs
node verify/replay.mjs
node verify/perf.mjs
node verify/e2e.spec.mjs
node verify/visual-diff.mjs                      # 加 --update 重生成 golden
node verify/mapping.mjs
node verify/uniqueness.mjs                       # 加 --board 打印平台对比
node verify/check-hashes.mjs
node verify/run-all.mjs                          # 8 项全跑

# ④ 素材清单自校验（等价 sha256sum -c）
Get-FileHash -Algorithm SHA256 (Import-Csv 素材清单.csv).path
```

## 4. 与竞标提案的对应

- AC1 四部分齐备：`00_需求.md`（R1–R16）、`01_输入素材/`（design 6 张原创风格帧 SVG+PNG、balance.md、data/waves.json、data/strings.json、docs/操作说明.md + 关卡设计说明.md、skeleton/ 起始工程）、`02_参考成品/`（index.html、src 12 个 JS 模块、styles.css、DESIGN.md、AI开发轨迹.md）、`03_验收材料/`（rubric.md、verify/ 8 个脚本 + golden、package.json/lock、README）。
- AC2 干净环境实跑：以上 §2 输出；安装仅 `npm ci`（playwright）；运行零依赖。
- AC3 rubric 可判定：V1–V5、F1–F12、Q1–Q7 共 24 条全部"是/否"；`mapping.mjs` 断言每条都有验证脚本。
- AC4 来源与授权：`素材清单.csv` 67 条（kind / source=原创或本包脚本生成 / license），`素材清单.sha256`，`LICENSE.txt`（MIT + AI 训练/评测/改写授权），`DATA_NOTICE.md`。
- AC5 指定场景与不重复：`00_需求.md` 标题与 `manifest.json` 同为「太空射击 / 网页游戏 / 专家」；`uniqueness.mjs` 11 项断言；`data/board-snapshot.json`、`data/board-comparison.csv`（32 条同场景）、`verify/README.md` 第 8 步人工复核见 §5。

## 5. 人工复核（唯一性 / AC5 平台检索记录）

- 检索平台：ClawHunt 公开板（https://clawhunt.store/marketplace 与站内搜索）。
- 检索日期：2026-12-28（北京时间）。
- 检索快照：`node verify/uniqueness.mjs --board` 拉取 `GET https://clawhunt.store/api/problems/?skip=0&limit=100&status=biddable&sort=featured`，抓取时间 `fetched_at=2026-12-28T13:40:11.518Z`（`03_验收材料/data/board-snapshot.json`，100 条）；同场景「太空射击」队列快照 32 条（10150–10181，`data/board-comparison.csv`）。
- 关键词结果：「星港残响」「轨道突围」「轨道突围 · 星港残响」在公开板与快照中命中 0 条；同场景既有条目为 10150–10181（含本题 10175），其子题/题名/素材/需求编号/ rubric 与本包均不同。
- 对照结论（是/否）：本包属指定场景「太空射击」与题型「网页游戏」，不与其他单重复 —— **是**。
- 结构化输出：`verify/uniqueness.json`（关键词命中 0、同场景条目说明、包内指纹 71/71 唯一）；如需独立复核，按 `verify/README.md` 第 8 步在平台检索框输入「星港残响」「太空射击」，记录命中条数与日期即可。
