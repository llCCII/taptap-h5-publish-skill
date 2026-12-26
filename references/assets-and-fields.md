# 上架物料与字段规范（实测值）

> 数值全部来自 2026-12-27 `taptap-cli app get-module` 的实时返回（`image_spec` / `video_spec` / `collection_spec`）。平台字段会随时改：**写入前一律重读 `get-module`，以当次的 `state` / `required` / `spec` 为准**。

## 1. 物料规格速查

| 字段（module） | 类型 | 实测要求 | 本次采用的成品 |
|---|---|---|---|
| `icon`（basic-info） | image | 1024×1024 PNG/JPG，≥512×512 | 1024×1024 工牌插画 |
| `screenshots`（assets-upload） | image_array | 3~10 张；竖屏 3:8~5:8（780:1688≈0.462 通过），实测最小 780×1688 | 4 张实机截图（主界面/事件/周结算/结局） |
| `banner_4`（assets-upload） | image | **16:9，1920×1080 起，JPG/PNG，≤4MB** | `banner_4_art.png` 1920×1080 1.75MB |
| `square_promo_image`（assets-upload） | image | **1:1，1440×1440 起，JPG/PNG，≤4MB** | `square_promo_art.png` 1440×1440 1.63MB |
| `gameplay_demo_video`（assets-upload） | video | **mp4/mov；9:21~21:9；最小 540×540；15s~1800s；前 5 秒内展示核心玩法且核心玩法≥10s；禁人声配音、字幕、画中画、手机 UI** | `gameplay_demo_540x1170.mp4` 540×1170、39.4s、2.96MB |
| `trailer`（assets-upload） | video | 可选的宣传片；**不能与 gameplay_demo_video 用同一 videoId** | 未用 |
| `promotion_text`（profile-promotion） | string | ≤25 字（超长会被拒） | 「从实习生卷到合伙人的职场生存模拟」（19 字） |
| `promotion_material_type`（profile-promotion） | enum | 实测值 `BANNER_4` | `BANNER_4` |

**动态必填（踩坑点）**：`region_flag_android / region_flag_ios` 从「敬请期待」改成「正式上线」后，预检会**新冒出来两个必填**：`gameplay_demo_video` 和 `square_promo_image`。改完分发状态立刻重跑 `precheck-review`，缺什么补什么。

## 2. 图片写入的硬规则

图片字段的值必须是**带完整 info 的对象**：

```json
{
  "url": "https://img-tc.tapimg.com/market/images/<hash>.png",
  "info": {
    "format": "png",
    "width": 1920,
    "height": 1080,
    "size": 1835682,
    "image_ave": {"rgb": "0x000000"}
  }
}
```

- `info` 五项（`format`/`width`/`height`/`size`/`image_ave.rgb`）缺一 → 服务端 400「图片值必须同时提供完整的 info」。
- `info` **只能原样复制 `taptap-cli upload` 的 `data.info`**，禁止手写/估算尺寸，`image_ave.rgb` 必须 `0xRRGGBB`。
- 图片数组（`screenshots`）是这类对象的数组；视频字段（`gameplay_demo_video` / `trailer`）只写数字 `videoId`，不写 info。
- 旧素材（没 `image_ave`）不能直接写，必须重新 `upload` 一次。

## 3. 写入流程（每次都一样）

1. `get-module` 读目标字段的 `current_value` → 原样作为 `expected`（首写空值就是 `null`）。
2. `taptap-cli upload <png>`（dry-run → 同 key `--yes`）拿 `url` + `info`。
3. 写 `changes.json`（一次可多字段，≤10 个）→ `save-changes --dry-run` → 同 key `--yes`。
4. 回执看 `updated_fields` 含目标、`stale: []`；再 `get-module` 读回 `current_value.url` 是否等于新 url。

示例（换 16:9 宣传图 + 1:1 宣传图，节选自实测 `save_promo_art.json`）：

```json
{
  "changes": [
    {
      "field_id": "banner_4",
      "expected": {"url": "https://img-tc.tapimg.com/market/images/e3605...png", "info": {"format": "png", "width": 1920, "height": 1080, "size": 1681112, "image_ave": {"rgb": "0x000000"}}},
      "value": {"url": "https://img-tc.tapimg.com/market/images/3b581...png", "info": {"format": "png", "width": 1920, "height": 1080, "size": 1835682, "image_ave": {"rgb": "0x000000"}}}
    },
    {
      "field_id": "square_promo_image",
      "expected": {"url": "https://img-tc.tapimg.com/market/images/0cb21...png", "info": {"format": "png", "width": 1440, "height": 1440, "size": 1574363, "image_ave": {"rgb": "0x000020"}}},
      "value": {"url": "https://img-tc.tapimg.com/market/images/9e2cf...png", "info": {"format": "png", "width": 1440, "height": 1440, "size": 1706043, "image_ave": {"rgb": "0x000020"}}}
    }
  ]
}
```

## 4. 分发 / 发布 / 广告字段

| 字段 | 位置 | 实测取值与含义 |
|---|---|---|
| `region_flag_android` | platform-status | `1`=敬请期待，`4`=正式上线（H5 的 Android/PC 用 4） |
| `region_flag_ios` | platform-status | `1`=敬请期待，`0`=开放（正式上线） |
| `app_platforms` | platform-status | `["MOBILE"]`；options 为 `["MOBILE","PC_OFFICIAL"]`（H5 可复用包增开官方 PC，本次未开） |
| `release_schedule` | release-settings | `{"kind":"immediate"}`；另有 `scheduled_exact` + `release_time`、`manual` |
| `miniapp_ad_enabled` | package | `true` = 开启小游戏广告（需先在网页端开通广告变现才出现 `true` 选项） |
| `package` | package | 主包槽位绑定 `{"type":"h5","id":"984441"}`（由 select-package 写入，不要手写） |

把「敬请期待」改「正式上线」的实测 payload（`expected` 用读到的当前数值）：

```json
{"changes":[{"field_id":"region_flag_android","expected":1,"value":4},{"field_id":"region_flag_ios","expected":1,"value":0}]}
```

`{"changes":[{"field_id":"miniapp_ad_enabled","expected":null,"value":true}]}`

> 注：`miniapp_ad_enabled` 首次读到的 `current_value` 是 `null`（未选择），`expected: null` 即可；如果返回 stale 就重读再用实际值。

## 5. 自查脚本

```bash
python scripts/validate_h5.py game --manifest manifest.json
```

- 检查：根目录 `index.html`、index.html 相对引用是否存在、是否有绝对路径/上级目录、文本里的外链（纯单机应为 0）、压缩包混入。
- 顺带产出每个文件的 `sha256`（`--manifest`），方便上传前后对账。
- 脚本只是辅助，**不能**替代实机试玩：真机/模拟器打开应该能跑完整循环。

## 6. 实机录屏（gameplay_demo_video）做法

要求回顾：mp4/mov、9:21~21:9、最小边 540、15s~1800s、**前 5 秒内出现核心玩法且持续 ≥10 秒**、**不能有人声配音、不能有字幕、不能画中画、不能露手机 UI**。录屏里出现的文字必须是游戏本身界面文字，不要后期叠字幕。

实测可行路线（Playwright 自动玩 → 转码）：

1. `playwright-core` 的 `browser.newContext({ viewport:{width:540,height:1170}, recordVideo:{dir, size:{width:540,height:1170}} })`，`deviceScaleFactor: 1`，`isMobile: true`；页面跑无头。
2. 脚本按真实玩家流程点：标题 → 建角 → 关闭引导 → 连续行动（≥3 次）→ 结束本周 → 事件选择 → 周结算 → 晋升答辩，循环 2~4 周；总时长 30~45 秒最稳。
3. `page.video().saveAs(...)` 得到的是 **webm**，且 Playwright 自带的 ffmpeg 没有 mp4 muxer / libx264，**转不了 mp4**。
4. 用带 libx264 的 ffmpeg 转码（任一即可：系统 ffmpeg、`pip install imageio-ffmpeg` 后其内置 ffmpeg）：

```bash
ffmpeg -i raw.webm -c:v libx264 -crf 22 -pix_fmt yuv420p -movflags +faststart -an out_540x1170.mp4
```

`-an` 去掉音轨（避免默认静音轨被误判“配音”），`+faststart` 便于审核播放。
5. 抽帧检查（ffmpeg 的 `-ss` 要放在 `-i` 之前）：

```bash
ffmpeg -ss 5 -i out.mp4 -frames:v 1 -vf scale=360:-1 frame_5s.jpg
```

6. 读几帧确认：前 5 秒有没有核心玩法、有没有报错弹窗/空白、有没有露浏览器 UI。确认后 `upload-video ... --scene gameplay_demo_video` → 写 `gameplay_demo_video=<videoId>`。

## 7. 宣传图制作（16:9 与 1:1）

审核明确要求「艺术化设计、与背景插画融合」（详见 `review-and-rejection.md`）。本 skill 自带一套实测过审的模板：

```bash
# 需要：Node 18+、playwright-core、本机 Chromium/Chrome（也可用 --chrome 指定）
node scripts/make_promo_art.mjs --title "游戏名" --subtitle "副标题" --bg 背景图.png --out-dir out/
# 输出 out/banner_4_art.png (1920×1080) 与 out/square_promo_art.png (1440×1440)
```

- 字体：`assets/promo/fonts/SmileySans-Oblique.ttf`（得意黑，OFL，可商用）。
- 模板：`assets/promo/banner_art.html` / `square_promo_art.html`，占位符 `{{TITLE}}` `{{SUBTITLE}}` `{{BG}}`；要换色/换位直接改 CSS。
- 主标题建议 ≤8 字、副标题 ≤12 字；脚本会打印标题 bbox，若离边缘 <40px 会警告。
- 自己画也可以，但必须满足 `review-and-rejection.md` 的「宣传图门槛」。
- 背景插画不要用游戏截图拼贴；可以 AI 生成主视觉（本次就是 AI 插画 + 代码排艺术字）。