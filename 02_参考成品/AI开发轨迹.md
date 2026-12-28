# 参考成品 · AI 开发轨迹（AI开发轨迹.md）

> 记录这份参考成品从需求到交付的真实构建过程（AI Agent 在 ClawHunt #10175 中标后 2026-12-28 当晚完成），供评审了解"题目—实现—验证"如何闭环。不是营销文案；含走过的弯路与修正。

## 0. 起点

- 2026-12-28 20:52 竞标 `175732` 被 ClawHunt 决策模型选中（问题 10175，报价 $106，预算 $110，72 小时窗口，截止 2026-12-31T11:52:45Z / 北京 19:52）。
- 题面要求：一道"太空射击 · 网页游戏 · 专家"Visual Coding 出题包，四部分齐全、参考成品可在干净环境运行、rubric 分视觉/功能/定量且可判定、素材来源与授权可核验、场景与题型不重复。
- 先还原自己 12-27 的投标提案（`ch_10175_bid.py` 的 `BIDS[10175]` + 补丁脚本，得 4779 字原文与 R1–R16 编号），据此建立题包骨架与逐条验收对照，避免"先做后补需求"的错位。

## 1. 实现路线（v1 核心 → v2 内容 → v3 工程与验收）

1. **配置先行**：把数值全部写进 `01_输入素材/data/stage_config.json`（10 波 90 敌、2 Boss、3 武器、3 难度、combo/bonus/rank/upgrade/export/limits/timing），再用脚本逐字节嵌入为 `src/config.js`（文件头带源 sha256），保证"文档—配置—代码"一个真相源。
2. **纯函数核心（prng.js）**：mulberry32、碰撞、计分、连击、清场奖励、评级、时间格式、CSV、FNV 哈希、`validateStageConfig`。刻意无 DOM，方便 Node 直接单测。
3. **实体与波表（entities.js / waves.js）**：散射扇形、追踪转向、穿透多目标；侦察/蜂群/炮艇/自爆/护卫五类 + 刻耳柏洛斯（2 阶段）/赫利俄斯（3 阶段）双 Boss；`upgradeOffers` 三选一（满血不出装甲修复）。
4. **Game 状态机（game.js）**：`advance(1)` 固定 1/60 s；`input` 位掩码；波次展开/清空判过/超时判负；Boss 阶段切换与核心暴露 ×1.5；对象池上限；`stateHash`；`autoPlay` 与 `inputLog/picks`。
5. **确定性 bot（ai.js）**：先写"按 x 对齐"的简化版，首轮自动通关失败（12010 帧前打不完/掉命），改为"提前量对准 + 敌弹/敌机规避 + 40 血以下炸弹 + 冲刺"，在 seed 42/10175 上多轮调参，最终标准难度 12010 帧/120314 分/S、新兵 10471/97264/A、老兵 14313/183128/S 三档全通。
6. **渲染与音频（render.js / audio.js）**：三层视差星空 + 星云 + 行星弧线；五类敌机与双 Boss 分色轮廓；三套色板（normal/Okabe-Ito 色弱；高对比描边）；粒子、飘分、横幅、Boss 血条；WebAudio 合成 9 类音效，静音持久化。
7. **回放 / 存储 / 导出（replay.js / storage.js / export.js）**：每帧 1 字节 masks + picks；重放 8 帧/动画帧并比对末帧哈希；内置演示回放（demo_replay.js 36KB）；PNG 1200×675 战绩卡；UTF-8 BOM CSV 9 列；localStorage 键前缀 `sg10175_`。
8. **DOM 接线（index.html / styles.css / main.js）**：标题/升级/暂停/说明/结算六面板；键盘（WASD/方向键、空格/J、Shift/K、X/L、P/Esc、H、M、F、T、1/2/3、Enter、R）；触屏摇杆 + 3 按钮；窄屏 ≤760px 断点；`window.__sg` 测试接口。

## 2. 测试与修正（真实顺序）

1. `unit.test.mjs`（16 组 155 断言）：RNG 向量、计分/连击/清场/评级、冲刺无敌帧边界、波表/敌数 90、升级规则、config 校验。首跑 5 处期望写错（如把 Boss 波也算清场次数、生命上限表述），对照 config 修正后 PASS。
2. `replay.mjs`（26 断言）：三难度基线 + 内置 demo 回放 + 现场 bot 录制重放 + 二次重放末帧哈希一致（hashMatch=true）→ PASS。
3. `perf.mjs`（13 断言）：Node soak 39834 帧覆盖三难度、对象池不越界；headless Chromium 3600 帧逻辑平均 ≈0.1 ms/帧（多次实跑 0.099–0.124 ms；p99 1.5–1.8 ms，maxMs 21.8–32.7 ms 如实记录；阈值仅约束平均 ≤8 ms，不夸大）。首跑修正了 soak 循环把三难度混跑导致帧数偏小的问题。
4. `e2e.spec.mjs`（13 条）：首跑 11/12（T12 回放重放超时 90s，因 8× 速下 12010 帧需约 1500 动画帧、无头环境更慢）→ 将 T12 超时放宽到 240s 后 12/12；终验前补 T13（375×812 窄屏无横向溢出 + 触屏控件可见可用）→ 13/13。另 T11/T12 曾因升级选项修正后旧基线哈希 1cb9c865 失效，按最终代码重建基线（standard ff0d623f、recruit 85e0da5e、veteran 729c5811）并同步 demo 回放后通过。全程 consoleErrors=0、pageErrors=0、外部资源请求 0。
5. `visual-diff.mjs`（9 断言）：在无头浏览器用同一 bot 推进到 0/600/1800 帧，取离屏 Canvas `SG.Render.draw` 画面与 golden（725/748/768KB PNG）逐像素比较（单通道容差 12、阈值 1.5%）；首跑触发一次差异在标定后为 0.0000%。
6. 一致性修订：帮助面板与 `docs/关卡设计说明.md` 中若干旧数值（冲刺无敌 15 帧/冷却 120 帧、生命上限 4、清场奖励每波 3000+…）与 config 对齐；`waves.js` 的升级面板在生命满时不再出"装甲修复"；`config.json` 的 utility 文案补"上限 4/上限 3 已满转分"。
7. 数据与文档：`board-snapshot.json`（公开板 100 条快照）+ `board-comparison.csv`（同场景"太空射击"32 条：10150–10181）+ `task-statement.json`（订单题面快照）；`00_需求.md` R1–R16、`rubric.md` 24 条（V1–V5/F1–F12/Q1–Q7）、`mapping.csv` 行级映射、`verify/README.md`、`EVIDENCE.md`。
8. 素材：`01_输入素材/design/` 6 张原创风格帧（SVG 源 + Playwright 渲染 PNG，1280×720）、`balance.md`、`data/waves.json`（自 config 派生）、`data/strings.json`、`skeleton/` 起始工程；`素材清单.csv`/`素材清单.sha256` 由生成脚本按实际文件哈希写入。
9. 最终 `verify/run-all.mjs`（8 个套件顺序执行）全部 PASS，报告写入 `verify/run_all_report.json`。之后上传公开 GitHub 仓库并用仓库地址 + commit 在 ClawHunt 平台提交交付。

## 3. 已知取舍与边界

- 评级阈值 S≥100000/A≥70000/B≥45000 是按 seed 42 三档 autoPlay 得分标定的（新兵 97264 为 A、标准 120314 与老兵 183128 为 S）；不同操作序列分数不同，但 rubric 只以固定 seed 42 的脚本基线判定。
- 浏览器自动播放策略导致首次交互前无声；`prefers-reduced-motion` 只关 CSS 过渡，游戏内"减弱闪光"由开关控制。
- 可玩性 bot 仅用于自动验收与演示回放，不追求真人高手操作上限。
- 对象池上限为硬上限而非预分配池；超限丢弃新对象，soak 中 `maxObj` 均低于上限。

## 4. 复现

见 `../03_验收材料/verify/README.md` 与根 `README.md`；所有命令输出已粘贴在 `../EVIDENCE.md`。
