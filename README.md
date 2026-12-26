# taptap-h5-publish · TapTap H5 小游戏上架 Skill

> 一份从真实上架实战里抽出来的 AI Agent Skill：让 Claude Code / Codex / DSH 等能直接用官方 `taptap-cli` 把纯前端 H5 小游戏**从 0 传到 TapTap 创意工坊、接好激励视频广告、过审上线**，并能在宣传图被审核打回时按配方翻修。

本 skill 的全部命令、参数、报错、审核意见都来自一次真实上架流程（2026-12-26 ~ 27）：
**《大厂生存指南：从实习生到合伙人》** 从设备码登录 → H5 上传 → 资质 → 开通广告 → 提审 → 上线（**4 小时 10 分过审**）→ 宣传图被批「素材待优化」→ 重做艺术字重提 → **12 分 19 秒二审通过、标签恢复「已上线」**，全程实测记录。

## 包含什么

```
taptap-h5-publish/
├── SKILL.md                      # 主入口：红线、阶段总览、快速路径、规格速记（Agent 触发后读它）
├── references/
│   ├── cli-workflow.md           # 全流程命令手册（登录/体检/上传/绑包/save-changes/预检提审/create-draft）
│   ├── assets-and-fields.md      # 物料规格表、图片 info 五字段、字段写入、录屏做法
│   ├── qualification-ads.md      # 开发者认证/签约/收款/开通广告、AI 声明/隐私/适龄、激励视频 API
│   ├── review-and-rejection.md   # 提审清单、实测时间线、审核原文、宣传图翻修配方
│   └── pitfalls.md               # 40 条实测踩坑
├── scripts/
│   ├── validate_h5.py            # 零依赖 H5 目录体检（入口/引用/外链/混入文件/sha256 manifest）
│   └── make_promo_art.mjs        # 一行命令生成 1920×1080 + 1440×1440 艺术字宣传图（Playwright）
├── assets/
│   ├── ad-bridge.js              # tap.createRewardedVideoAd 可靠封装（只认 isEnded、reject 自动重试）
│   ├── ad-bridge.test.mjs        # 配套 Playwright 自测（6 项断言）
│   └── promo/                    # 16:9 / 1:1 宣传图 HTML 模板 + 得意黑 Smiley Sans 字体（OFL）
├── docs/
│   ├── demo-banner-16x9.png      # 用模板 + 脚本实拍出来的成品示例（16:9）
│   └── demo-square-1x1.png       # 成品示例（1:1）
├── README.md
├── LICENSE                       # MIT
└── .gitignore
```

## 它解决哪些痛点

| 痛点 | 本 skill 给什么 |
|---|---|
| 不知道先做什么后做什么 | 0→8 阶段总览表 + 每阶段该跑哪条命令该看哪份参考 |
| 图片字段老报 400 | 实测规则：`{url, info}` 五字段只能整块复制 `upload` 返回值，`rgb` 不能写 `true`/中文（`pitfalls.md`） |
| 上传/绑定/提审命令记不住 | `cli-workflow.md` 每条命令都是实测复制即用，附 `--dry-run` 同 key `--yes` 读回节奏 |
| 资质卡住不知道卡哪 | 「未认证 → SUBMIT_ELIGIBILITY」等前置依赖 + 三份实测通过 JSON（AI 声明 / 隐私不处理 / 12+） |
| 广告不知道怎么接 | 网页开通→`miniapp_ad_enabled=true`→`tap.createRewardedVideoAd({})` 无需 adUnitId→现成 `ad-bridge.js` + 自测 |
| 宣传图被审核打回 | 审核原文拆解 + 可直接跑的“得意黑艺术字 + 渐变 + 立体描边 + 倾斜 + 暖光融合”模板与脚本 |
| 录屏不合规 | Playwright 录 webm → ffmpeg 转 mp4（Playwright 自带 ffmpeg 没 libx264 这个坑也写了）、前 5s 玩法/时长/禁项 |
| 上线后想改资料 | 线上版只读 → `create-draft` → expected 全部作废重读 → 换图重提 的完整步骤 |

## 如何使用

1. **装 CLI 并登录**（需本机 Node/npm）：

   ```bash
   npm i -g @taptap/cli
   taptap-cli version
   taptap-cli auth login --no-wait --json   # 把 verification_url 交给用户本人授权
   ```

2. **把本文件夹放进你的 Agent skills 目录**（任选其一，按你用的 harness）：

   ```bash
   # Claude Code
   cp -r taptap-h5-publish ~/.claude/skills/
   # Codex / 通用 agents
   cp -r taptap-h5-publish ~/.agents/skills/
   # 其它支持 SKILL.md 的 Agent：放进其 skills 目录即可（Windows 同样，复制整个文件夹）
   ```

3. **对 Agent 说话**，例如：

   > “用 taptap-h5-publish 把这个 `game/` 目录上架 TapTap 创意工坊，接激励视频广告。”
   > “我的 TapTap 宣传图被审核说像临时排版，帮我按 skill 重做。”

4. 想单独用脚本（不依赖 Agent）：

   ```bash
   python scripts/validate_h5.py game/ --manifest out/manifest.json
   node scripts/make_promo_art.mjs --title "大厂生存指南" --subtitle "从实习生到合伙人" --bg bg.png --out-dir out/
   node assets/ad-bridge.test.mjs --chrome "/path/to/chrome.exe"
   ```

   > `make_promo_art.mjs` 与 `ad-bridge.test.mjs` 需要 `playwright-core`（`npm i playwright-core`）和本机 Chrome/Chromium；不装也可以，脚本会给出明确报错。

## 实测数据一览

- CLI：`@taptap/cli` **2026.12.25**（contract 3）
- H5 包：整目录上传 8 个文件 / 43.9KB / `h5VersionId 984441`
- 审核：2026-12-27 01:27:34 提交 → 05:38:22 通过并上线（**约 4 小时 10 分**）
- 宣传图驳回 → 开新草稿换图 → 预检 `passed`、`blockers=0` → 重提：全程 ~2.5 分钟；**12 分 19 秒后二审通过，标签恢复「已上线」**
- `ad-bridge.js` 自测 6 项断言全过；`validate_h5.py` 跑真项目 PASS

## 致谢与参考

本 skill 在结构和清单上参考了以下开源项目与官方资料（均为 MIT / 官方文档）：

- [flutter-zcj/h5-game-taptap](https://github.com/flutter-zcj/h5-game-taptap) —— 阶段式 TapTap H5 上架技能，宣传图/美术驳回规避清单（三次驳回沉淀）、pack_h5、review_evidence
- [paipiange2/ai-minigame-publisher](https://github.com/paipiange2/ai-minigame-publisher) —— 13 平台一键发布，TapTap 走 `taptap-cli upload-h5-package` → `audit:submit`
- [BaronCyrus/ShipMyGame](https://github.com/BaronCyrus/ShipMyGame) —— Unity 多平台上架的结构（references/templates）
- [taptap/instant-games-open-mcp](https://github.com/taptap/instant-games-open-mcp) · [taptap/maker-mcp](https://github.com/taptap/maker-mcp) · npm `@taptap/cli`
- 官方在线技能文档：`developer.taptap.cn/v3/cli/skills/`
- 字体：[Smiley Sans 得意黑](https://github.com/atelier-anchor/smiley-sans)（SIL OFL 1.1，可商用，许可证在 `assets/promo/fonts/`）

## 免责声明

- 平台规则、CLI 参数会变：动手前以 `taptap-cli <cmd> --help`、`taptap-cli skills read <name>` 与开发者后台实际提示为准。
- 本 skill 是经验沉淀，**不承诺任何审核结果或过审时间**；所有“需要用户本人同意”的不可逆操作（提审即上线、撤回审核等）必须由操作者确认。
- 示例中的游戏名称、素材仅作演示；你的游戏请使用自己的原创素材与如实声明。

## License

[MIT](./LICENSE) © 2026 llCCII