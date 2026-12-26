# 审核、驳回与“素材待优化”翻修

## 1. 提审前自查清单（逐条打勾再点 submit-review）

- [ ] `precheck-review`：`preaudit_status=passed`、`blockers=[]`、`warnings=[]`、`version_id` 与 snapshot 一致
- [ ] 资质：AI 声明 / 适龄 / 隐私 全部 approved；`submission_eligibility=eligible`
- [ ] 广告：`miniapp_ad_enabled=true` 已选；`ads` 状态 active；广告桥已接 `tap.createRewardedVideoAd` 且自测 PASS
- [ ] 分发：`region_flag_android=4`、`region_flag_ios=0`（正式上线）；`release_schedule` 已确认（本次 immediate）
- [ ] 物料：icon、截图（≥3 张，实机）、16:9 宣传图、1:1 宣传图、实机录屏 全部已写 → 读回 `current_value` 与上传 url/videoId 一致
- [ ] 文字：标题/简介无“保过/包过/第一/最”等违规承诺；简介与实际玩法一致
- [ ] 宣传图：**艺术字标题 + 与插画融合 + 只含完整游戏标题**（详见第 3 节，这一项最容易翻车）
- [ ] 录屏：前 5 秒核心玩法、≥10 秒、≥15 秒；无人声、无字幕、无画中画、无手机 UI
- [ ] 声明真实：不联网/无内购/无 AI 内容/无 IP 授权 与游戏事实一致
- [ ] 已向用户说明：过审将按 immediate 自动上线，不可撤回（提交是不可逆操作）

## 2. 实测时间线（2026-12-27，北京时间）

| 时间 | 事件 |
|---|---|
| 01:27:34 | `submit-review`（immediate）→ `reviewing`，version `V-20261226` / version_id 1589570 |
| 05:38:22 | `review_approved` → `published`，**约 4 小时 10 分钟**过审并上线（官方口径通常 1–3 个工作日） |
| 06:10 左右 | `list-versions` 读回：`status=online`，`status_label=已上线（素材待优化）`，`status_reason` 附宣传图整改意见 |
| 06:16:35 | 按意见重做两张宣传图 → `create-draft` 基于线上版开新草稿 `V-20261227` / version_id 1601092 |
| 06:19:08 | 换图 → `precheck-review` passed → `submit-review` → `reviewing`（等二审） |
| 06:31:27 | 二审 `review_approved` → `published`，**12 分 19 秒**通过；`status_label=已上线`（不再带「素材待优化」），`V-20261227` 为当前线上版 |

要点：
- **过审 ≠ 没意见**：审核会在通过的同时给 `status_label` 加「（素材待优化）」并在 `status_reason` 写整改原文。游戏已经在线，但素材要按意见改完重新提审。
- **整改通过 = 二审很快 + 标签变干净**：实测换图重提 12 分钟过审，`status_label` 从「已上线（素材待优化）」变回「已上线」。看到标签干净、`status_reason` 消失才算整改完成。
- 过审后不用撤回；直接 `create-draft` 开新草稿改图重提即可（步骤见 `cli-workflow.md` 第 7 节）。
- `get-version` 的 `logs[]` 每个事件有 `updated_time`（unix 秒），按它算耗时；`list-versions` 的 `list[]` 同时保留两个 online 版本（旧版带后缀、新版干净），按 `version` 区分。

## 3. 审核原文（宣传图被批“临时排版感”）

> 1. 您的宣传图（16:9）-android 中标题文字“大厂生存指南：从实习生到合伙人”直接使用默认无衬线粗体、纯色平涂且缺少美术设计，仅横排放在左侧大面积暗色空白区域，与背景插画缺少融合，整体呈现临时排版感。请对标题进行艺术化设计与排版优化后再重新提交。
> 2. 您的宣传图（1:1）-android 中标题文字“大厂生存指南：从实习生到合伙人”直接使用默认无衬线粗体、纯色平涂且缺少美术设计，直接叠加在画面底部且贴近边缘、与背景插画缺少融合，整体呈现临时排版感。请对标题进行艺术化设计与排版优化后再重新提交。

翻译成分数点：
1. 字体＝系统默认（微软雅黑 900 之类）粗体 → 必须换**有设计感的展示字体**；
2. 纯色平涂 → 要有**渐变/描边/立体/光效**等层级；
3. 横排丢在左侧大暗区 → 构图要**压进画面、跟场景互动**（光晕呼应灯光、横幅压在工位上、倾斜）；
4. 1:1 贴底贴边 → 留足边距（实测 ≥80px）；
5. 气质：一眼像正式游戏 logo，而不是用 HTML 随手打的字。

另有一条更早的预检教训：16:9 原图带副标题/口号等多行文案 → 预检要求删到「只有完整游戏标题」。**宣传图上不要放：副标题、口号、按钮、价格、评分、日期、二维码、平台 logo。**

## 4. 本次翻修的配方（模板已内置）

脚本：`node scripts/make_promo_art.mjs --title "大厂生存指南" --subtitle "从实习生到合伙人" --bg 背景.png --out-dir out/`（模板 `assets/promo/*.html`，字体 `assets/promo/fonts/SmileySans-Oblique.ttf`）

| 层 | 做法（16:9 1920×1080 / 1:1 1440×1440） |
|---|---|
| 字体 | **得意黑 Smiley Sans Oblique**（开源 OFL，斜体自带冲劲，明显不是系统默认字） |
| 主标题 | 234px（方图 204px），字距 8px，白→金竖向渐变（`background-clip:text`）+ 24px 深蓝 `-webkit-text-stroke` + 2px 步进的 24px 立体挤出（多层 `text-shadow`）+ 暖橙外发光 44px/120px |
| 副标题 | 金色斜切横幅（`linear-gradient(100deg,#ffd257,#ffab2e,#ff7f17)`），深蓝描边 9px + 硬投影 12px + 大投影，内嵌两枚四角星；字号 144px / 123px；深色字 `#17112e` |
| 整组 | `rotate(-4.5deg)`；16:9 放左侧（left 92 / top 236），**横幅右端压到工位画面**；1:1 放左下（left 120 / bottom 110，标题 bbox 左 88、右 1130、底 1327，四边留白 ≥88px） |
| 融合 | 背景上叠 `radial-gradient` 暖橙光晕（对齐台灯暖光）+ 左→右/下→上暗角渐变；星点与灯光呼应；标题/横幅都压在插画上而不是留在大暗区 |
| 分辨率 | 16:9 1920×1080；1:1 1440×1440；PNG；均 <2MB（上限 4MB） |

对照结果：换图前是“白字+黄字两行微软雅黑”；换图后是“白→金渐变 + 立体描边 + 斜切 + 金色横幅 + 暖光”的完整 logo lockup。重提后预检 `preaudit passed`、`blockers=0`。

## 5. 社区经验（来自 GitHub 同行的驳回沉淀，供加固）

引用并改写自 `flutter-zcj/h5-game-taptap`（MIT，2026-12-23 三次驳回沉淀）：
- 宣传图必须是专门设计的主视觉：**禁止直接用游戏截图、禁止图标/UI 拼接、禁止低清放大**；16:9 与 1:1 都要原生高清。
- 必须同时有：清晰可辨的标题/LOGO、能传递风格与玩法的主体元素（主角 + 核心物件 + 场景）、有层次的排版。
- 标题必须艺术字（书法/圆润/霓虹/像素等任选，但要贴合题材）；**禁止默认无衬线粗体直接打；禁止把标题放进半透明圆角矩形底框**。
- 缩略图尺寸下标题仍要可读；标题与背景明暗反差要够。
- 游戏内美术：别用基础几何色块拼角色/道具/建筑；全游戏美术风格统一（不要像素+矢量混搭）；UI 成套游戏化、别是通用网页卡片；截图挑最好看的一帧；宣传图品质要与游戏内一致。
- **预检出现宣传图 advisory 时当阻断处理**，先改再提，不要带 advisory 硬提。

> 说明：这些是社区经验而非官方规则原文；以你当次 `precheck-review` 返回与审核原文为准。

## 6. 附：我们最初被预检提示的“多余文案”

第一版 16:9 宣传图带了副标题/小字，`precheck-review` 的预审意见要求删成“只有完整游戏标题”。改成纯标题后通过预检。**结论：宣传图 = 标题艺术字 + 插画，不加任何别的文字。**

## 7. 二审若再被驳回

1. `list-versions` 看 `status_label` / `status_reason` 原文；
2. 只改被点名的素材（重新 `upload` → 读回 `current_value` 作 `expected` → `save-changes`）；
3. 重新 `prepare-review-snapshot` → `precheck-review` → `submit-review`（新意图换新 idempotency-key）；
4. 读回 `get-version` 确认 `reviewing`，并如实告知用户等平台结果，不要预测过审时间。