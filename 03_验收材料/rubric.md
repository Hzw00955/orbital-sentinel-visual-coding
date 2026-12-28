# 03 验收 rubric

题包：**星港残响 · 轨道突围**（太空射击 · 网页游戏 · 专家 · ClawHunt #10175）
判定口径：每条均为**是/否**二元判定。**是** = 满足"是"列表全部条件；**否** = 任一条不满足。行号不写死，以实际文件为准。

## 一、视觉（V1–V5）

| 编号 | 检查项 | 是（通过条件） | 否（不通过条件） | 验证方式 |
| --- | --- | --- | --- | --- |
| V1 | 主题画面与原创绘制 | 标题与游戏画面可辨认：深空星野+弧形轨道地平线、玩家舰、≥3 类造型不同的敌机、玩家/敌方发光弹道、爆炸粒子；标题为「星港残响 · 轨道突围」；无外部图片/字体/占位图 | 否：画面空白/仅色块；使用外部图片或占位文字；标题不符 | `verify/e2e.spec.mjs` 截图 `screenshots/01_title.png`、`02_playing.png`；`verify/visual-diff.mjs` 三帧 golden；人工目检 |
| V2 | 关键帧像素稳定 | `seed=42` 标准难度第 0/600/1800 帧重渲染与 `golden/kf{0,600,1800}.png` 逐像素（单通道容忍 ±12）差异像素占比 ≤1.5%，且画面 1280×720 | 否：任一帧差异 >1.5% 或尺寸不符；状态帧号不对（tick≠目标帧） | `node verify/visual-diff.mjs`（输出 `visual_report.json`，逐帧 ratio） |
| V3 | 敌我辨识与配色无障碍 | 正常配色含 5 类敌机 + 2 Boss 的分色与形状差异；`colorblind` 使用 Okabe-Ito 8 色；`highContrast` 背景星点/描边加亮加粗且 `body.hc` 生效（F 键） | 否：敌机与弹幕同色不可分；无 `body.hc` 切换或色板未替换 | `verify/e2e.spec.mjs` T8（`body.hc`）；`verify/unit.test.mjs`/`prng.js` 校验；`render.js` 的 `PAL.normal` 与 `PAL.cb` 对照人工审查 |
| V4 | 面板与 HUD 信息层级 | HUD 含得分、连击、第 n/10 波标题、生命、武器 Lv、爆破弹；Boss 出现时显示 Boss 名称/阶段/血量条；标题/升级/暂停/说明/结算 6 个面板在 1440×900 下完整、无重叠裁切；样式表含 ≤760px 窄屏断点（触屏摇杆与 3 按钮可见） | 否：HUD 缺项；面板相互遮挡或超出视口；无窄屏断点 | `verify/e2e.spec.mjs` T2/T3/T10 截图（`screenshots/01–07*.png`）与断言；目检 `styles.css` 的 `@media (max-width: 760px)` |
| V5 | 动效反馈与减弱闪光 | 默认有受击闪屏、镜头震动、粒子、飘分、横幅、Boss 警报；勾选"减弱闪光抖动"（或回放）时关闭闪屏/震屏/星点闪烁；CSS 在 `prefers-reduced-motion: reduce` 下关闭过渡 | 否：开关无效；减弱模式仍闪屏/抖动；无该选项 | `verify/unit.test.mjs`（渲染选项不参与逻辑）；`styles.css` 的 `prefers-reduced-motion` 规则；`render.js` 中 `reducedFlash` 分支；`e2e.spec.mjs` T2 控件存在 |

## 二、功能（F1–F12）

| 编号 | 检查项 | 是（通过条件） | 否（不通过条件） | 验证方式 |
| --- | --- | --- | --- | --- |
| F1 | 开局与基础操作 | 页面加载 `__SG_READY__=true`；默认难度"标准"、种子 42、画布 1280×720；Enter 或按钮开局后 `phase=playing`、tick 推进、HUD 出现；方向键/WASD 移动、空格连射使 `shots` 增加 | 否：加载报错；开局后 tick 不推进；移动/射击无效 | `verify/e2e.spec.mjs` T1–T4 |
| F2 | 冲刺与爆破弹 | 初始 2 冲刺充能、1 爆破弹；按 Shift 后充能减 1；按 X 后炸弹 -1 且 `enemyBullets=0`；冲刺 15 帧无敌、受击 72 帧无敌逻辑正确 | 否：按键无效；敌弹未被清空；无敌帧边界不符 | `verify/e2e.spec.mjs` T5；`verify/unit.test.mjs` 冲刺/无敌帧边界组 |
| F3 | 暂停/说明/静音/高对比 | P 暂停后 tick 不变、面板显示，再按恢复；H 打开说明且游戏暂停，Esc 关说明回暂停面板；M 切换静音文案与 `settings.muted`；F 切换 `body.hc` 与 `settings.highContrast`；T 切换自动射击并写 localStorage | 否：暂停仍掉帧；说明不暂停；按键未改设置/未持久化 | `verify/e2e.spec.mjs` T6–T8 |
| F4 | 难度、种子与设置持久化 | 切"新兵"+种子 10175 开局后 `snapshot.difficulty=recruit`、`seed=10175`；`sg10175_settings` 含对应 JSON；返回标题 UI 保持所选 | 否：难度/种子不生效；刷新/返回后丢失；localStorage 键名不符 | `verify/e2e.spec.mjs` T2、T9 |
| F5 | 十波完整通关 | 标准难度 seed 42 的 autoPlay：胜利、到达 10/10 波、`frames=12010`、`result.score=120314`、`rank=S`；击杀 89、最大连击 5、命中率与 `expected_game_runs.json` 基线一致；失败/超时路径会进入 `result` 且评级为 `—` | 否：未通关/超时；得分或帧数与基线不一致；失败无结算 | `verify/e2e.spec.mjs` T10；`verify/unit.test.mjs` 计分/奖励/评级组；`verify/replay.mjs` |
| F6 | 结果页、战绩表与最高分 | 结算页显示标题、得分 120314、评级 S、用时 3:20.2、到达 10/10 波；`history` 1 条且表格 1 行；`best.standard=120314`；刷新后最高分行含"标准 120314"且历史仍在 | 否：结算缺字段；结果不写入历史/最高分；刷新丢失 | `verify/e2e.spec.mjs` T10（含 `page.reload()`） |
| F7 | 三项导出 | 战绩卡 PNG 为合法 PNG 且 1200×675、大小 >20KB、文件名以 `星港残响_战绩卡_` 开头；CSV 以 UTF-8 BOM 开头、表头为 `时间,难度,结果,得分,击杀,命中率,最大连击,用时秒,评级`、≥2 数据行且含 `120314` 与 `标准`；回放 JSON 含 `seed=42`、`frames=12010`、`masks.length=12010`、`picks.length=9`、`stateHash=ff0d623f`、`result.score=120314` | 否：任一导出缺失/尺寸错/BOM 缺失/列数不符/JSON 字段缺 | `verify/e2e.spec.mjs` T11（保存到 `verify/output/export_card.png`、`export_history.csv`、`export_replay.json`） |
| F8 | 回放导入与末帧校验 | `setInputFiles` 导入回放 JSON 后以 8 帧/动画帧重放到终局：`replayState.done=true`、`hashMatch=true`、消费 12010 masks，结算副标题含"回放校验 通过（末帧哈希一致）"；回放不增加 `history` | 否：导入无反应/超时；哈希不一致；回放写入存档 | `verify/e2e.spec.mjs` T12；`verify/replay.mjs`（demo 与两次录制回放哈希一致） |
| F9 | 升级三选一与武器等级 | 每波（含 Boss 波）肃清后 3 个选项；未满级武器优先且每项升 1 级并切换当前武器；生命已满不再出"装甲修复"；满级后掉落转分；`pick=9` 次记录于回放 | 否：选项数≠3；满血仍出装甲；选后等级/武器不生效；回放 picks 数不符 | `verify/unit.test.mjs` T15；`verify/replay.mjs` picks=9；`game.js chooseUpgrade` 审查 |
| F10 | 敌机/Boss/波表数值 | `validateStageConfig` 0 错误：10 波、第 5/10 波 Boss、5 类普通敌 + 2 Boss 都出现、3 武器各 3 级、combo.max=5、三难度倍率、评级阈值、导出 1200×675；`totalEnemies=90`；Boss 阶段 65%/50%/30% 边界与核心弱点 ×1.5 生效 | 否：校验报错；波表敌数/波次/Boss 错误；关卡数值与 config 不符 | `verify/unit.test.mjs` T1、T12–T16；`01_输入素材/data/stage_config.json` 为唯一数值源 |
| F11 | 无障碍选项与自动射击 | 标题页有 4 个开关（高对比/减弱闪光/色弱/自动射击）；T 切换后 `settings.autoFire` 与 checkbox 同步并落盘；自动射击开启后无需按空格 `shots` 自然增长（逻辑 `mergedInput().fire` 含 autoFire） | 否：开关缺失/不同步；自动射击无效 | `verify/e2e.spec.mjs` T2、T8；`main.js mergedInput` 审查 |
| F12 | 本机存档与历史表格 | localStorage 前缀 `sg10175_` 下存 settings/history/best；history 最多 10 条（`export.historyMax=10`），表格只渲染历史行；页面刷新后 `history`/`best` 仍在；不发起任何网络请求 | 否：键名前缀不符；历史 >10 条或刷新丢失；写入时发网络请求 | `verify/e2e.spec.mjs` T1（外部资源 0 条）、T10；`storage.js`/`config.js` 审查 |

## 三、定量（Q1–Q7）

| 编号 | 指标 | 是（通过阈值） | 否（不通过阈值） | 验证方式/证据 |
| --- | --- | --- | --- | --- |
| Q1 | 零报错与零外部请求 | e2e 运行 13/13 通过且 `consoleErrors=0`、`pageErrors=0`；加载时 `performance.getEntriesByType('resource')` 中 http(s) 条目数 = 0 | 否：任一测试失败；存在 console/page error；存在外部 http(s) 资源 | `verify/report.json`（`ok:true`、`consoleErrors:[]`、`pageErrors:[]`）；`verify/e2e.spec.mjs` T1 |
| Q2 | 确定性与回放哈希 | `seed=42` 标准 12010 帧末帧 `stateHash=ff0d623f`；demo 回放、现场 bot 录制回放、回放二次重放三者的末帧哈希同一；e2e T12 `hashMatch=true` | 否：任一哈希不同；重放消费 masks 数≠12010 | `verify/replay.mjs`（`replay_report.json`：26/26 PASS）；`verify/e2e.spec.mjs` T11–T12 |
| Q3 | 三难度基线 | `01_输入素材/data/expected_game_runs.json` 与实跑一致：recruit 10471 帧 / 97264 / A / 85e0da5e；standard 12010 / 120314 / S / ff0d623f；veteran 15850 / 178124 / S / 729c5811 | 否：任一难度帧数/得分/评级/哈希不一致 | `verify/unit.test.mjs` Q 组与 `verify/replay.mjs` 的基线校验 |
| Q4 | 性能与对象池 | Node soak：帧数 ≥36000（实际 39834）；`maxObj` 玩家子弹 ≤240、敌弹 ≤480、粒子 ≤360、掉落 ≤30；headless Chromium 3600 帧逻辑平均 `avgMs` ≤8 ms（多次实跑 0.099–0.124 ms） | 否：帧数不足；任一类对象越界；浏览器平均帧时 >8 ms | `verify/perf.mjs` → `performance.json`（13/13 PASS） |
| Q5 | 关键帧视觉稳定 | 3 帧（0/600/1800）与 golden 像素差异占比均 ≤1.5%（实测 0.0000%）；三帧尺寸均 1280×720 且 tick 对齐 | 否：任一帧 >1.5%；尺寸不符；tick 不对齐 | `verify/visual-diff.mjs` → `visual_report.json`（9/9 PASS） |
| Q6 | 测试套件全绿 | unit 16/16（155 断言）、replay 26/26、e2e 13/13、perf 13/13、visual 9/9、mapping 全部断言通过、uniqueness 全部断言通过、check-hashes 全部通过；汇总 `run-all` 退出码 0 | 否：任一子套件失败或非零退出 | `verify/run-all.mjs` 输出 `run_all_report.json` |
| Q7 | 配置/素材/清单一致性 | `stage_config.json` 校验 0 错误；`config.js` 内嵌 sha256 与 `stage_config.json` 字节一致；`素材清单.csv` 中每个文件存在、字节数与 sha256 匹配；`素材清单.sha256` 可用 `sha256sum -c` 校验；`manifest.json` 的 scene/type/difficulty 与 `00_需求.md` 与 config.meta 一致 | 否：任一不一致；存在缺文件/哈希不符 | `verify/check-hashes.mjs`；`verify/mapping.mjs`；`verify/unit.test.mjs` T1/T12 |

## 四、与任务 AC 的对应

- AC1 四部分齐全 → V1–V5、F1–F12、Q1–Q7 全部条目 + `00_需求.md`/`01_输入素材/`/`02_参考成品/`/`03_验收材料/` 目录结构（mapping.mjs 检查）。
- AC2 可运行且逐条对应 → F1–F12、Q1–Q6 全部通过；`verify/mapping.csv` 给出 R1–R16 ↔ rubric ↔ 脚本断言的行级映射。
- AC3 rubric 三类（视觉/功能/定量）各有是/否达标条件 → 本文件 24 条全部为二元判定并附验证命令。
- AC4 来源与授权 → `LICENSE.txt`、`素材清单.csv`、`素材清单.sha256`；Q7 由 `check-hashes.mjs` 自动校验。
- AC5 属指定场景且不重复 → `manifest.json`、`00_需求.md`、`01_输入素材/data/board-comparison.csv`、`verify/uniqueness.mjs`（包内指纹去重 + 与 ClawHunt 公开板同场景/题型条目对比）；人工复核步骤见 `verify/README.md` 第 8 步与 `EVIDENCE.md`。
