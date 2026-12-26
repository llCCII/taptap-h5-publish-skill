---
name: taptap-h5-publish
description: 把纯前端 H5 小游戏通过官方 taptap-cli 上架 TapTap 创意工坊并接入激励视频广告的实战 skill。覆盖设备码登录、H5 整目录上传与主包绑定、物料（图标/截图/16:9 宣传图/1:1 宣传图/实机录屏）规格与上传、资质（AI 声明/适龄/隐私）、开通广告与 H5 激励视频桥接、预检提审、上线后换图重提、以及宣传图被审核打回的翻修做法。当用户说“把 H5 游戏传到 TapTap”“TapTap 小游戏上架”“taptap-cli”“创意工坊发布”“TapTap 激励广告 / 广告变现”“宣传图被审核驳回怎么改”时使用。
---

# TapTap H5 小游戏上架（taptap-cli 实战版）

> 来源：2026-12-26~27 把一个纯 H5 文字游戏《大厂生存指南：从实习生到合伙人》从 0 上架 TapTap 创意工坊并开通激励视频广告的完整实测（`@taptap/cli` 2026.12.25）。
> 命令以 `taptap-cli <cmd> --help` 与 `taptap-cli skills read <name>` 为准——内置文档永远最新。

## 红线（动手前先读）

1. **不可逆操作必须先获得用户明确同意**：`submit-review` + `release_schedule=immediate`（过审即自动上线）、`withdraw-review`、`app.publish-now`。做 `--dry-run` 不需要，但 `--yes` 前要讲清楚后果。
2. **需要用户本人做的，只给链接不代做**：开发者实名认证、激励计划签约、收款信息、网页点「开通广告变现」、扫设备码登录、TapTap 平台授权。
3. **声明必须如实**：`app_features`（是否联网/内购/AI 内容/IP 授权）、隐私「不处理个人信息」、适龄分级——按游戏事实填；不确定就先问，不为了过审乱填。
4. **不夸大**：只有 `get-version` 读回 `status=online` 才说“已上线”；`reviewing` 只说“已提交，等审核”，不承诺过审时间。
5. **全程实测节奏**：`--dry-run` → 同 key `--yes` → **读回**（`get-module` / `get-version`）才算做完。

## 阶段总览（按顺序）

| 阶段 | 做什么 | 详细参考 |
|---|---|---|
| 0 准备 | `taptap-cli version` / `auth status --json` / `overview --json`；没登录 → 设备码登录 | `references/cli-workflow.md` §0–1 |
| 1 建应用/体检 | 已有 app 就直接只读体检：`list-versions`、`get-module`、`analyze-status`、`+readiness` | `cli-workflow.md` §2 |
| 2 打包上传 H5 | `validate_h5.py` 校验目录 → `upload-h5-package` → `select-package` 绑 main 槽 | `cli-workflow.md` §3、`assets-and-fields.md` §6 |
| 3 物料 | icon / 截图 3~10 张 / 16:9 宣传图 / 1:1 宣传图 / 实机录屏 → `upload`、`upload-video` → `save-changes` | `references/assets-and-fields.md` |
| 4 资质 | AI 声明 + 判断事实、隐私不处理、适龄分级；用户完成认证/签约/收款 | `references/qualification-ads.md` §1–2 |
| 5 广告 | 网页开通 → `integrate ads --check` → `miniapp_ad_enabled=true` → H5 接 `tap.createRewardedVideoAd` | `references/qualification-ads.md` §3、`assets/ad-bridge.js` |
| 6 预检提审 | `prepare-review-snapshot` → `precheck-review`（blockers=0）→ 用户同意 → `submit-review` → 读回 | `cli-workflow.md` §6 |
| 7 等结果/上线 | `list-versions` 轮询；看到 `online` 或「已上线（素材待优化）」 | `references/review-and-rejection.md` §2 |
| 8 被驳回/翻修 | 看 `status_reason` → 只改被点名素材 → 线上版只读时 `create-draft` → 重提 | `review-and-rejection.md` §4–7 |

每一步卡住时先查 `references/pitfalls.md`（40 条实测坑，含字段格式、snapshot、stale、ffmpeg 等）。

## 最小快速路径（已有 H5、已登录、已认证）

```bash
# 0) 校验目录 + 上传 + 绑包
python scripts/validate_h5.py game/ --manifest out/manifest.json
taptap-cli upload-h5-package game --app-id <APP> --dev-id <DEV> --screen-orientation 1 --idempotency-key h5-upload-<app>-r1 --dry-run
taptap-cli upload-h5-package game --app-id <APP> --dev-id <DEV> --screen-orientation 1 --idempotency-key h5-upload-<app>-r1 --yes
taptap-cli app list-packages --app-id <APP> --dev-id <DEV>
taptap-cli app select-package --app-id <APP> --dev-id <DEV> --data @select_main.json --idempotency-key sel-main-<app>-r1 --yes
# select_main.json: {"slot":"main","package":{"type":"h5","id":"<h5VersionId>"},"expected":{"kind":"none"}}

# 1) 图片/视频上传（拿到 url+info 五字段 / videoId）
taptap-cli upload <png> --app-id <APP> --dev-id <DEV> --idempotency-key up-<name>-r1 --yes
taptap-cli upload-video <mp4> --app-id <APP> --dev-id <DEV> --scene gameplay_demo_video --idempotency-key up-video-r1 --yes

# 2) 写字段：changes 里 expected = 刚读到的 current_value，value = 新值
taptap-cli app save-changes --app-id <APP> --dev-id <DEV> --data @changes.json --idempotency-key chg-<name>-r1 --dry-run
taptap-cli app save-changes --app-id <APP> --dev-id <DEV> --data @changes.json --idempotency-key chg-<name>-r1 --yes
# 读回：updated_fields 含目标字段、stale: []；再 get-module 看 current_value 真的变了

# 3) 预检 → 提审 → 读回
taptap-cli app prepare-review-snapshot --app-id <APP> --dev-id <DEV>
taptap-cli app precheck-review --app-id <APP> --dev-id <DEV> --data '{"release_schedule":{"kind":"immediate"}}'
taptap-cli app submit-review --app-id <APP> --dev-id <DEV> --data '{"release_schedule":{"kind":"immediate"}}' --idempotency-key submit-<app>-r1 --yes
taptap-cli app list-versions --app-id <APP> --dev-id <DEV>
```

## 三个自带脚本/组件

| 东西 | 用途 | 用法 |
|---|---|---|
| `scripts/validate_h5.py` | 零依赖 H5 目录体检：入口 `index.html`、相对路径引用、外链/绝对路径、`node_modules`/隐藏文件混入、可输出 sha256 manifest | `python scripts/validate_h5.py game/ --manifest out/manifest.json` |
| `scripts/make_promo_art.mjs` | 用内置宣传图模板（得意黑艺术字）批量出 **1920×1080 16:9** + **1440×1440 1:1** 宣传图，并打印文字 bbox 边距警告 | `node scripts/make_promo_art.mjs --title "标题" --subtitle "副标题" --bg bg.png --out-dir out/`（需 `playwright-core` + 本机 Chrome） |
| `assets/ad-bridge.js` + `assets/ad-bridge.test.mjs` | 官方激励视频 `tap.createRewardedVideoAd({})` 的可靠封装（只认 `isEnded`、show reject 自动 load 重试、无 tap 降级 null）；配套 Playwright 自测脚本 | `node assets/ad-bridge.test.mjs --chrome <chrome.exe>`（不传路径默认测 `assets/ad-bridge.js`） |

宣传图模板与字体：`assets/promo/banner_art.html`、`assets/promo/square_promo_art.html`、`assets/promo/fonts/SmileySans-Oblique.ttf`（OFL，见同目录 LICENSE）；成品示例：`docs/demo-banner-16x9.png`、`docs/demo-square-1x1.png`。

## 关键规格速记（完整表在 `references/assets-and-fields.md`）

- **H5 包**：入口 `index.html` 在目录根；单包实测 ~44KB（没限制但别塞 node_modules；上限以平台为准）；`--screen-orientation 1` = 竖屏，`0` = 横屏。
- **icon**：1024×1024 PNG（写入 `basic-info.icon`）。
- **截图**：3~10 张；实测 780×1688 竖屏通过；要实机截图。
- **banner_4（16:9）**：1920×1080，≤4MB；**只含完整游戏标题的艺术字**，别加副标题/口号。
- **square_promo_image（1:1）**：1440×1440，≤4MB；同上。
- **gameplay_demo_video**：mp4/mov；9:21~21:9；最小边 ≥540；15~1800s；前 5s 必须出现核心玩法且持续 ≥10s；禁人声/字幕/画中画/手机 UI；写字段时 value 是**数字 videoId**。
- **trailer 与 gameplay_demo_video 不可同 videoId**。
- **改「正式上线（android=4 / ios=0）」后** 会新增动态必填：`gameplay_demo_video` + `square_promo_image`。
- **广告**：H5 激励视频是 `tap.createRewardedVideoAd({})`（**无需 adUnitId**），发奖只认 `onClose(res => res.isEnded === true)`。

## 审核一票否决点（最容易返工）

1. 宣传图“默认无衬线粗体 + 纯色平涂 + 没设计 + 与插画不融合” → 必须**设计字体 + 渐变/描边/立体 + 倾斜压进插画**（本次实测被打回原文与翻修配方见 `references/review-and-rejection.md`）。
2. 宣传图多行文案/口号/按钮/价格 → 预检直接点名删。
3. 录屏前 5s 没玩法 / 有人声字幕 / 宽高比或时长越界。
4. 未认证开发者、未开通广告就提审 → `SUBMIT_ELIGIBILITY` / `MINIAPP_AD_CHOICE_REQUIRED` 阻塞。
5. 带预检 advisory 硬提 → 过审后变成「已上线（素材待优化）」，要开新草稿重做重审。

## 给用户的汇报模板

```markdown
| 项 | 状态 |
|---|---|
| H5 包 | h5VersionId 984441（43.9KB，竖屏） |
| 主包绑定 | main = h5:984441 |
| 物料 | icon / 截图×4 / 16:9 / 1:1 / 录屏 videoId 6359018 全部已写入 |
| 资质 | AI 声明 approved · 适龄 12+ approved · 隐私 不处理个人信息 approved |
| 广告 | 激励视频 active · miniapp_ad_enabled=true |
| 版本 | V-20261226 · precheck passed · 已提交，审核中 |
```
最后一行要按 `list-versions` 的真实状态写，不要写预期。

## 参考文件

- `references/cli-workflow.md`：全部命令与参数、登录、只读体检、上传绑定、预检提审、上线后 create-draft、PowerShell 小抄。
- `references/assets-and-fields.md`：物料规格表、图片 info 五字段、save-changes 写法、分发/发布/广告字段、录屏做法、宣传图脚本用法。
- `references/qualification-ads.md`：开发者认证/签约/收款/开通广告、资质三类声明实测 JSON、激励视频 API 与广告位设计。
- `references/review-and-rejection.md`：提审自查清单、实测时间线、审核驳回原文、宣传图翻修配方、同行驳回沉淀。
- `references/pitfalls.md`：40 条实测踩坑。