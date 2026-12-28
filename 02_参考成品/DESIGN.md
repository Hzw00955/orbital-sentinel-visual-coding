# 02 参考成品 · 设计说明（DESIGN.md）

《星港残响 · 轨道突围》— 零依赖、纯静态、固定 60Hz 的可复现竖版太空射击参考成品（专家级 Visual Coding 题）。本文件说明文件结构、模块职责、数据流、确定性与验收接口；玩法与需求见 `../01_输入素材/docs/操作说明.md` 与 `../00_需求.md`。

## 1. 目录与启动

```
02_参考成品/
├─ index.html          页面骨架：画布 + HUD + 标题/升级/暂停/说明/结算面板
├─ styles.css          设计令牌、布局、窄屏断点（≤760px）、prefers-reduced-motion
├─ src/
│  ├─ prng.js          核心工具（SG.core）：mulberry32、几何/碰撞、计分、哈希、时间、config 校验
│  ├─ config.js        由 01_输入素材/data/stage_config.json 逐字节嵌入（文件头带 sha256）
│  ├─ entities.js      子弹/敌机/掉落/粒子/升级选项工厂（buildVolley、makeEnemy、makeDrop…）
│  ├─ waves.js         波表展开（buildQueue / totalEnemies / isBossWave / upgradeOffers）
│  ├─ ai.js            自动试玩（autoPlay）用的确定性机器人
│  ├─ replay.js        回放序列化/录制/重放/末帧哈希校验
│  ├─ storage.js       localStorage 存取（前缀 sg10175_）
│  ├─ game.js          Game 状态机：标题→战斗→升级→暂停→结算；主循环 advance(1)
│  ├─ audio.js         WebAudio 合成音效 + 静音
│  ├─ render.js        Canvas2D 绘制（背景/实体/特效/HUD/横幅）
│  ├─ export.js        战绩卡 PNG、历史 CSV（UTF-8 BOM）、回放 JSON 导出
│  ├─ demo_replay.js   内置演示回放（seed 42 标准 12010 帧，36KB 内嵌）
│  └─ main.js          DOM 接线、输入、测试接口 window.__sg、加载顺序、面板切换
└─ DESIGN.md / AI开发轨迹.md
```

启动：`file://` 直接打开 `index.html`，或 `python -m http.server 4173 -d 02_参考成品`。无任何外部请求。

## 2. 模块边界与数据流

- **prng.js**：`mulberry32(seed)` → 递增 rng；`SG.core` 导出 `clamp / circleHit / scoreForKill / nextCombo / clearBonus / rankOf / formatTime / accuracyOf / csvEscape / CSV_HEADER / buildCsv / hashString / normalizeSeed / weaponMaxLevel / weaponLabel / validateStageConfig`。无 DOM 依赖，Node 可直接 `vm.runInThisContext` 单测。
- **config.js**：`SG.CONFIG`（= stage_config.json）。唯一数值来源：难度、玩家、武器、敌人、Boss、波表、连击/清场/评级、升级、导出、limits、timing。
- **entities.js**：按 config 生成弹幕（散射扇形/追踪/穿透）、敌机、掉落与粒子；`buildVolley(cfg, weapon, level, x, y)`。
- **waves.js**：`buildQueue(waveCfg)` 把 10 波 spawn 组展开为 `{f,type,x}` 队列；`totalEnemies`=90；`upgradeOffers(cfg, levels, curLives)` 三选一（武器优先，满血不出装甲修复，兜底情报分析）。
- **game.js（核心状态机）**：`new SG.Game(cfg)`；`startRun({seed, difficulty})`；`advance(n)` 固定 1/60 s 逻辑步（不读真实时间）；`input` 为 `{left,right,up,down,fire,dash,bomb}`；`chooseUpgrade(i)`；`stateHash()`；`snapshot()`；`autoPlay({seed,difficulty,maxFrames})`；`this.inputLog`（每逻辑帧 1 字节掩码）与 `this.picks` 供回放。
- **ai.js**：确定性 bot：按敌机提前量对准、躲敌弹与敌机、40 血以下用炸弹解围；不读实时时钟，只用游戏状态，因此 autoPlay 可复现。
- **replay.js**：`record(game, {createdAt})` → `{version, seed, difficulty, frames, masks, picks, stateHash, result}`；`run(cfg, data)` 新建 Game 注入 masks/picks 按 8 帧/动画帧重放（也可固定步长）→ 返回末帧哈希与是否一致。
- **storage.js / export.js**：`sg10175_*` 持久化；战绩卡 Canvas2D 1200×675 生成 PNG blob 下载；历史 CSV 带 BOM 9 列；回放 JSON 文件名带难度/时间戳。
- **render.js**：`SG.Render.draw(game, ctx, opts)` 纯绘制（三套色板：normal/colorblind + highContrast；reducedFlash 开关）；`SG.Render.drawCard(result, offscreenCtx)` 画战绩卡；HUD 由 main.js 每帧写 DOM。
- **main.js**：`window.__sg` 测试接口（`ready / start / state / snapshot / autoPlay / chooseUpgrade / press / release / exportCard / exportCsv / exportReplay / importReplay / history / settings` 等，详见源文件末尾）；键盘/触屏/鼠标事件；面板切换；拒绝一切外部资源。

## 3. 确定性与回放

- 逻辑：`advance(1)` 一次只推进 1 帧；所有随机来自 `this.rng = mulberry32(seed)`；不用 `Math.random`，不读 `Date.now()`（回放时间戳仅在导出时生成）。
- 状态哈希：`stateHash()` 用 FNV-1a 混入 tick、玩家位置/生命/无敌/充能/武器/等级、得分、连击、波次、敌机与子弹与掉落计数、Boss 血量等；seed=42 标准难度通关末帧 = `ff0d623f`。
- 回放：`masks` 为每逻辑帧 1 字节位掩码；录制时 `game.inputLog` 按帧追加；重放时用 `masks[i]` 还原输入（升级选择来自 `picks`），逐帧推进；末帧哈希比较。
- 验收基线（seed 42，`autoPlay`）：recruit 10471 帧/97264 分/A；standard 12010 帧/120314 分/S；veteran 14313 帧/183128 分/S（哈希见 `verify/replay_report.json` 与 `expected_game_runs.json`）。

## 4. 渲染与性能

- 单 Canvas 1280×720，按容器等比缩放（CSS `aspect-ratio`），高 DPR 时不改逻辑坐标。
- 对象池硬上限来自 config.limits；游戏在生成前检查 `pool.length < limit`，超出丢弃新对象。
- 背景星空为预生成点阵；粒子/飘分为轻量对象；`performance.now()` 仅用于 `main.js` 记录渲染耗时并在页脚显示（不参与逻辑）。
- `timing.firstFrameBudgetMs = 1500` 记录在 config；`verify/perf.mjs` 在 Node 中 soak（39834 帧覆盖三难度）与 headless Chromium 3600 帧计时，写 `verify/performance.json`。

## 5. 无障碍与响应式

- 标题页 4 开关：强对比（`body.hc`，更亮描边/星点）、减弱闪光（关闭受击闪屏/镜头抖动/星点闪烁）、色弱友好（Okabe-Ito 8 色）、自动射击；`M` 静音、`F` 强对比、`T` 自动射击。
- 键盘可完成全部流程（含 `1/2/3` 升级、`R` 重开、`Esc` 从说明返回暂停）；触屏：左摇杆 + 射击/冲刺/爆破 3 按钮 + 顶栏暂停；窄屏 ≤760px 断点，无横向溢出（e2e T13）。
- `styles.css` 在 `prefers-reduced-motion: reduce` 下禁用过渡动画。

## 6. 如何验收（一眼版）

```powershell
cd 03_验收材料
node verify/unit.test.mjs      # 16/16，155 断言
node verify/replay.mjs         # 26/26，三难度基线 + 回放哈希
node verify/perf.mjs           # 13/13，soak + 浏览器帧时
node verify/e2e.spec.mjs       # 13/13，Playwright 全流程 + 导出 + 回放导入 + 窄屏
node verify/visual-diff.mjs    # 9/9，3 关键帧像素差 0.0000%
node verify/mapping.mjs        # 需求↔rubric↔脚本 映射
node verify/uniqueness.mjs     # AC5 场景/题型 + 指纹去重 + 公开板对比
node verify/check-hashes.mjs   # 素材清单 sha256 全过
node verify/run-all.mjs        # 一次跑完以上 8 个
```

原始输出与关键数字见根目录 `EVIDENCE.md`。

## 7. 依赖与授权

- 运行时零依赖；验收脚本仅需 Node 24、Playwright（`03_验收材料/package.json` 的 devDependency）与 `npx playwright install chromium`。
- 代码/图形/音效为本单原创或由随包脚本生成；授权 MIT + 明确允许 AI 训练/评测/改写（见根目录 `LICENSE.txt`），逐文件来源见 `素材清单.csv` 与 `素材清单.sha256`，数据说明见 `DATA_NOTICE.md`。
