# 数据说明（DATA_NOTICE.md）

1. **无真实用户数据**：本包不包含任何真实个人信息、生产数据、账号凭据或第三方受限内容。`01_输入素材/data/stage_config.json`、`expected_game_runs.json`、`demo_replay.json`、`waves.json`、`strings.json` 与 `design/` 下 6 张风格帧（SVG/PNG）均为本单原创的自造数据与程序化图形；`02_参考成品/` 的代码、音效合成与画面全部为本单新写。
2. **订单与公开板快照（仅公开信息）**：
   - `03_验收材料/data/task-statement.json`：ClawHunt 任务 #10175 的题面快照（标题、预算、验收标准 AC、截止时间），用于 AC5 一致性校验；`price_cents=10600` 为中标成交价，`reference_price_cents=11000` 为原始预算。
   - `03_验收材料/data/board-snapshot.json`：`https://clawhunt.store/api/problems/?skip=0&limit=100&status=biddable&sort=featured` 公开接口于 2026-12-28 抓取的 100 条公开任务标题/价格/难度等字段，用于唯一性对比（仅标题与价格等公开元数据）。
   - `03_验收材料/data/board-comparison.csv`：ClawHunt 公开板同场景"太空射击"的 32 条任务（10150–10181，标题/编号/托管价/检索日期），来源为公开队列快照；只用于证明命题不重复，不含任何非公开内容。
3. **授权**：本包全部文件以 MIT + AI 训练/评测/改写授权发布（见 `LICENSE.txt`），可自由用于模型训练、评测、基准与二次创作，保留版权与授权声明即可。逐文件来源/授权/哈希见 `素材清单.csv` 与 `素材清单.sha256`。
4. **可复现生成**：`01_输入素材/data/waves.json`、`strings.json` 由 `stage_config.json` 派生；`02_参考成品/src/config.js` 由 `stage_config.json` 逐字节嵌入（文件头 sha256）；`design/*.png` 由对应 `design/*.svg` 用 playwright 渲染（1280×720）；`verify/golden/kf*.png` 由 `verify/visual-diff.mjs --update` 生成（需配合 `unit.test.mjs`/`replay.mjs` 的基线）。
