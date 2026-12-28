# 星港残响 · 轨道突围 — 专家级 Visual Coding 题包

- 场景（scene）：**太空射击**
- 题型（type）：**网页游戏**（Visual Coding 创意编程任务）
- 难度（difficulty）：**专家**
- 平台：ClawHunt #10175（B1 Visual Coding 网页游戏·太空射击·专家·#01248）；报价 $106（预算 $110），交付窗口 72 小时（截止 2026-12-31T11:52:45Z / 北京时间 19:52）
- 一句话：用**纯静态零依赖 HTML5 Canvas2D** 做出《星港残响 · 轨道突围》——固定 60Hz、种子化 PRNG、10 波关卡、双多阶段 Boss、3 类可升级武器、回放哈希校验、战绩卡/CSV/回放导出——并把"怎么验"做成可重复执行的脚本。
- 交付日期：2026-12-28

## 目录 ↔ 题目 AC 对照

| 题目 AC（平台题面） | 交付物 | 验证 |
| --- | --- | --- |
| **AC1** 一道完整的"太空射击·网页游戏·专家"Visual Coding 题：（原始需求、输入素材、参考成品、rubric）四部分齐全，放一个目录/仓库 | `00_需求.md`、`01_输入素材/`、`02_参考成品/`、`03_验收材料/`、本 `README.md` | `node 03_验收材料/verify/mapping.mjs`（四部分 + 文件 + R1–R16 ↔ rubric 24 条映射） |
| **AC2** 参考成品能在干净环境启动运行，与原始需求逐条对应，达可交付水准 | `02_参考成品/index.html`（`file://` 直接可玩，或 `python -m http.server 4173 -d 02_参考成品`） | `EVIDENCE.md` 原始命令输出；`verify/unit.test.mjs`、`replay.mjs`、`perf.mjs`、`e2e.spec.mjs`（13/13）全绿；`verify/mapping.csv` 行级对应 |
| **AC3** rubric 对视觉、功能、定量结果各有可判定（是/否）的达标条件 | `03_验收材料/rubric.md`：V1–V5（视觉）、F1–F12（功能）、Q1–Q7（定量）共 24 条二元判定 | `node 03_验收材料/verify/mapping.mjs` 检查每条都有"是/否"列与可执行断言；`mapping.csv` 给出 R↔rubric↔脚本 |
| **AC4** 附素材来源与授权说明（覆盖训练并允许改写） | `LICENSE.txt`（MIT + 明确 AI 训练/评测/改写授权）、`素材清单.csv`（文件｜来源｜生成脚本或种子｜sha256｜授权）、`素材清单.sha256`、`DATA_NOTICE.md` | `node 03_验收材料/verify/check-hashes.mjs`（逐文件 sha256/字节/来源/授权；`sha256sum -c` 等价） |
| **AC5** 属指定场景与题型，不与其他单重复 | `manifest.json`（scene=太空射击、type=网页游戏、difficulty=专家）；`00_需求.md` 标题同值；`03_验收材料/data/board-comparison.csv`（同场景 32 条：10150–10181）与 `board-snapshot.json`（100 条）；`verify/uniqueness.mjs` | `node 03_验收材料/verify/uniqueness.mjs`：三处一致 + 包内文件指纹无重复 + 命题/关键词与公开板无交集 → `unique-fingerprints.json`、`uniqueness.json`；人工复核见 `verify/README.md` 第 10 步与 `EVIDENCE.md` 第 8 节 |

## 30 秒上手

```powershell
# 1) 直接玩（无构建、无依赖）
Start-Process "02_参考成品\index.html"
# 或：python -m http.server 4173 -d 02_参考成品

# 2) 全量验收（一次跑完 8 个套件）
cd 03_验收材料
npm ci
npx playwright install chromium
node verify/run-all.mjs
```

操作：`Enter` 开始；`WASD/方向键` 移动；`空格/J` 射击；`Shift/K` 冲刺；`X/L` 爆破弹；`P/Esc` 暂停；`H` 说明；`M` 静音；`F` 强对比；`T` 自动射击；`1/2/3` 升级选择；`R` 重开。详见 `01_输入素材/docs/操作说明.md`。

## 包内容

- **`00_需求.md`**：三幕演进式需求 R1–R16（v1 核心循环 R1–R6；v2 内容与表现 R7–R11；v3 工程与评测 R12–R16），每条带达标条件与边界，附 AC 对照。
- **`01_输入素材/`**：
  - `data/stage_config.json`（唯一数值源：10 波/90 敌/2 Boss/3 武器/3 难度/计分/评级/升级/导出/对象上限/首帧预算）、`expected_game_runs.json`（三难度基线）、`demo_replay.json`、`waves.json`、`strings.json`
  - `design/`：6 张原创风格帧（玩家舰、侦察/蜂群、炮艇/自爆/护卫、刻耳柏洛斯、赫利俄斯、战斗 HUD；SVG 源 + PNG 1280×720）、`balance.md`（波表、武器 DPS、敌人/Boss 数值）
  - `docs/操作说明.md`、`docs/关卡设计说明.md`
  - `skeleton/`：起始工程（空壳页面 + 60Hz 循环/输入骨架 + 占位绘制 + 测试桩，不含实现）
- **`02_参考成品/`**：`index.html` + `styles.css` + `src/`（prng/config/entities/waves/ai/replay/storage/game/audio/render/export/demo_replay/main）+ `DESIGN.md` + `AI开发轨迹.md`；运行时零依赖、零外部请求、`file://` 可玩。
- **`03_验收材料/`**：`rubric.md`（24 条）+ `verify/`（8 个脚本 + `run-all.mjs` + `mapping.csv` + golden 关键帧）+ `data/`（题面/公开板快照/同场景对比）。
- **根文件**：`README.md`、`EVIDENCE.md`（实际命令与原始输出）、`LICENSE.txt`、`DATA_NOTICE.md`、`manifest.json`、`素材清单.csv`、`素材清单.sha256`。

## 验收基线与关键数字（seed 42，标准难度，autoPlay 全通关）

| 项 | 值 |
| --- | --- |
| 通关帧数 / 得分 / 评级 | 12010 帧 / 120314 分 / S（击杀 89、最大连击 5、命中率 38.58%） |
| 新兵 / 老兵基线 | 10471 帧/97264/A；14313 帧/183128/S |
| 末帧哈希 | standard `ff0d623f`（新兵 `85e0da5e`、老兵 `729c5811`） |
| visual-diff | 0/600/1800 帧像素差 0.0000%（阈值 1.5%） |
| perf | soak 39834 帧对象池不越界；浏览器 3600 帧逻辑平均 ≈0.1 ms/帧（多次实跑 0.099–0.124 ms）（≤8 ms） |
| e2e | 13/13，consoleErrors=0、pageErrors=0、外部请求 0 |
| 套件汇总 | unit 16/16（155 断言）、replay 26/26、perf 13/13、e2e 13/13、visual 9/9、mapping 7/7、uniqueness 9/9、check-hashes 6/6；`run-all` ALL PASS（具体数字见 `EVIDENCE.md` 与 `verify/run_all_report.json`） |

> 注：如后续修改任何源码/数值，需同步更新基线并重跑全部 verify；golden 可用 `node verify/visual-diff.mjs --update` 重生成。详见 `03_验收材料/verify/README.md`。

## 不重复声明（AC5）

- 命题《星港残响 · 轨道突围》为自拟；与 ClawHunt 公开板快照（100 条）及同场景"太空射击"既有 32 条模板单（10150–10181）在**题名、子题（十波双 Boss+核心弱点+三武器三选一升级）、素材（全原创 SVG/PNG 程序化）、数据（stage_config 单一源）、需求编号（R1–R16 三幕演进）、rubric（24 条二元+脚本断言行级映射）**六个维度均不同。
- 自动校验：`node 03_验收材料/verify/uniqueness.mjs`（关键词命中 0、公开板快照无同题名、包内指纹无重复）。
- 人工检索复核：见 `EVIDENCE.md` 第 8 节（平台搜索 `星港残响` / `轨道突围` / `太空射击`，检索日期 2026-12-28）。

## 许可

MIT + 明确授权 AI 训练/评测/改写（见 `LICENSE.txt`）；数据说明见 `DATA_NOTICE.md`；逐文件来源/哈希见 `素材清单.csv`。
