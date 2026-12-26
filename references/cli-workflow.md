# taptap-cli 全流程命令手册（实测版）

> 基于 2026-12-26 ~ 12-27 实测：`@taptap/cli` **v2026.12.25**（contract 3）、developerId 603298、app 1211420（《大厂生存指南：从实习生到合伙人》，H5 创意工坊，已上线）。
> 命令会随 CLI 版本更新：动手前先 `taptap-cli version`、`taptap-cli <cmd> --help`、`taptap-cli skills read <name>`（内置技能文档永远比本文件新）。
> 所有写操作统一节奏：**先 `--dry-run` 看请求 → 同一个 `--idempotency-key` 换 `--yes` 执行 → 读回确认**。

## 0. 安装与自检

```bash
npm i -g @taptap/cli
taptap-cli version                 # {"name":"@taptap/cli","version":"2026.12.25","contract":"3"}
taptap-cli auth status --json      # 查看登录态
taptap-cli doctor                  # 本机配置/凭证/连通性
taptap-cli skills list             # 内置技能：taptap-app-edit / taptap-qualification / taptap-materials / taptap-package-management ...
taptap-cli skills read taptap-app-edit   # 读内置技能正文（永远以它为准）
taptap-cli schema app save-changes       # 查看某个命令的完整入参 schema
```

## 1. 设备码登录（需要用户本人点链接/扫码）

```bash
taptap-cli auth login --no-wait --json
# 返回 verification_url / device_code / expires_at_unix / interval_seconds
# 把 verification_url 原样交给用户 → 用户浏览器授权（可转二维码）
taptap-cli auth login --device-code <device_code> --expires-at-unix <expires_at_unix> --interval-seconds <interval_seconds>
```

- 用户说“扫完了/授权了”后，用同一 `device-code` 续跑即可；过期就重新 `--no-wait`。
- 不要打印/落盘 token、device code。登录后的凭证由 CLI 自己保管。

## 2. 只读体检（先读再写）

```bash
taptap-cli overview --json                                   # 当前账号可见的厂商 / 游戏
taptap-cli app list-versions --app-id <APP> --dev-id <DEV>   # 版本列表：version / status / status_label / status_reason / last_event
taptap-cli app get-version --app-id <APP> --dev-id <DEV> --data '{"version":"V-20261226"}'
taptap-cli app analyze-status --app-id <APP> --dev-id <DEV>  # 资料体检
taptap-cli app +readiness --dev-id <DEV> --app-id <APP> --json   # 整版准备度（可加 --with-precheck）
taptap-cli app get-module --app-id <APP> --dev-id <DEV> --data '{"module_id":"assets-upload"}'
taptap-cli app list-packages --app-id <APP> --dev-id <DEV>
```

常用 module_id：

| module_id | 关键字段 |
|---|---|
| `basic-info` | `title` `description` `category` `icon` |
| `assets-upload` | `screenshots` `banner_4` `square_promo_image` `trailer` `gameplay_demo_video`（另有 `*_ios` 可选覆盖） |
| `profile-promotion` | `promotion_text` `promotion_material_type` |
| `platform-status` | `app_platforms` `region_flag_android` `region_flag_ios` |
| `package` | `package`（槽位绑定） `miniapp_ad_enabled` |
| `release-settings` | `release_method` `release_schedule` `release_time` |

> 注意：没有 `app platform-status` 这个子命令，平台状态用 `get-module --data '{"module_id":"platform-status"}'`。

## 3. 上传 H5 整目录 & 绑定主包

```bash
# 目录入口必须在根：game/index.html；路径必须相对当前工作目录（cwd）内
taptap-cli upload-h5-package game --app-id <APP> --dev-id <DEV> --screen-orientation 1 --idempotency-key h5-upload-<app>-r1 --dry-run
taptap-cli upload-h5-package game --app-id <APP> --dev-id <DEV> --screen-orientation 1 --idempotency-key h5-upload-<app>-r1 --yes
```

实测回执（`data` 里）：`h5VersionId: 984441`、`h5PackageId: 380046`、`artifactId: 432190`、`packageSize: 43946`、`archive_preflight.entrypoint: "game/index.html"`，并且**自带 `nextCommand` / `applyCommand`**（就是下一步的 select-package 命令，直接复制改 `--dry-run`→`--yes`）。

```bash
taptap-cli app list-packages --app-id <APP> --dev-id <DEV>
# 读 package_slots.main.expected（首次是 {"kind":"none"}）与 candidate id

taptap-cli app select-package --dev-id <DEV> --app-id <APP> --data @select_main.json --idempotency-key sel-main-<app>-r1 --dry-run
taptap-cli app select-package --dev-id <DEV> --app-id <APP> --data @select_main.json --idempotency-key sel-main-<app>-r1 --yes
```

`select_main.json`：

```json
{"slot":"main","package":{"type":"h5","id":"984441"},"expected":{"kind":"none"}}
```

回执：`{"package_id":"984441","status":"updated","revision":1589570,"version_id":"1589570"}`。

## 4. 上传图片 / 视频（拿到 url+info / videoId）

```bash
# 图片：返回 data.assetId / data.url / data.info{format,width,height,size,image_ave{rgb}}
taptap-cli upload _research/store/banner_4_art.png --app-id <APP> --dev-id <DEV> --idempotency-key upload-banner-<app>-r1 --dry-run
taptap-cli upload _research/store/banner_4_art.png --app-id <APP> --dev-id <DEV> --idempotency-key upload-banner-<app>-r1 --yes

# 视频：返回 data.videoId（数字，例如 6359018）；--scene gameplay_demo_video | trailer
taptap-cli upload-video _research/video_raw/gameplay_demo_540x1170.mp4 --app-id <APP> --dev-id <DEV> --scene gameplay_demo_video --idempotency-key upload-video-<app>-r1 --dry-run
taptap-cli upload-video _research/video_raw/gameplay_demo_540x1170.mp4 --app-id <APP> --dev-id <DEV> --scene gameplay_demo_video --idempotency-key upload-video-<app>-r1 --yes
```

- 文件必须在 cwd 内（绝对路径、`..`、越界符号链接会被拒）；跨目录素材先拷进项目目录。
- `--dry-run` 只生成预览，不产生上传写入。
- 拿到 `videoId` 即视为上传完成，**直接写字段**，不要轮询转码/审核状态。

## 5. save-changes（字段写入）

```bash
taptap-cli app save-changes --app-id <APP> --dev-id <DEV> --data @changes.json --idempotency-key <key> --dry-run
taptap-cli app save-changes --app-id <APP> --dev-id <DEV> --data @changes.json --idempotency-key <key> --yes
```

`changes.json` 结构：`{"changes":[{"field_id":"...","expected":<读到的 current_value 或 null>,"value":<新值>}, ...]}`（每批 ≤10 字段）。

成功回执要看：`data.result.updated_fields` 含目标字段、`stale: []`、`revision` 增加。**`stale` 非空 = 没写进去/冲突，重读模块再改，不要盲目换 key 重放。**

## 6. 预检 → 提审 → 读回

```bash
taptap-cli app prepare-review-snapshot --app-id <APP> --dev-id <DEV>
# 返回 version_id / revision / status=ready / warnings；记住 version_id

taptap-cli app precheck-review --app-id <APP> --dev-id <DEV> --data '{"release_schedule":{"kind":"immediate"}}'
# 看 preaudit_status=passed、blockers=[]、warnings=[]、version_id 与上一步一致

taptap-cli app submit-review --app-id <APP> --dev-id <DEV> --data '{"release_schedule":{"kind":"immediate"}}' --idempotency-key submit-<app>-r1 --dry-run
taptap-cli app submit-review --app-id <APP> --dev-id <DEV> --data '{"release_schedule":{"kind":"immediate"}}' --idempotency-key submit-<app>-r1 --yes
# 回执：data.result{audit_id, status:"reviewing", version_id} + handoff

taptap-cli app get-version --app-id <APP> --dev-id <DEV> --data '{"version":"V-YYYYMMDD"}'
# 读回 status=reviewing，logs 最新一条 event=review_submitted
```

- `submit-review` 的业务入参**只有 `release_schedule`**（`{"kind":"immediate"}` / `{"kind":"scheduled_exact","release_time":<unix秒>}` / `{"kind":"manual"}`）。
- 预检和提审必须用同一个 `release_schedule`。
- `get-version` 的入参 key 是 `version`（字符串版本号，如 `V-20261226`），不是 `version_id`。

## 7. 上线后改资料/换图（新草稿 → 重提）

线上版本（`status=online`）是只读的；`+readiness` 的 `lifecycle: online`、`submission.state: read_only`、`next_actions: check_editable_draft`。

```bash
taptap-cli app create-draft --dev-id <DEV> --app-id <APP> --idempotency-key draft-<app>-promo-r1 --dry-run
taptap-cli app create-draft --dev-id <DEV> --app-id <APP> --idempotency-key draft-<app>-promo-r1 --yes
# 回执：{"based_on_version_id":"1589570","status":"draft","version_id":"1601092"}
# 新草稿拿到**新的 version_id 与 revision**，之前读到的 expected 全部作废，必须重新 get-module 读 current_value

# 之后同上：get-module → upload → save-changes → prepare-review-snapshot → precheck-review → submit-review → get-version
# 实测：线上 V-20261226(1589570) → 新草稿 V-20261227(1601092)，改两张宣传图后重提 reviewing → 12 分 19 秒后 review_approved/published，status_label 恢复「已上线」
```

## 8. 状态速查

```bash
taptap-cli app list-versions --app-id <APP> --dev-id <DEV>
# list[]: version / version_id / status / status_label / status_reason / last_event
# status: draft / reviewing / rejected / scheduled / manual_ready / online / offline
# status_label 可能是「已上线（素材待优化）」这种带审核备注的变体，status_reason 是审核原文
```

公开商店页（过审上线后才可展示）：`https://www.taptap.cn/app/<APP>`；开发者后台资料页（CLI 回执的 handoff.link）：
`https://developer.taptap.cn/v3/<DEV>/app/<APP>/store/update`。

## 9. PowerShell 小抄

- 传 JSON 文件：`--data @_research/cli_docs/changes.json`（相对 cwd）。
- 解析回执：`$j = (taptap-cli ... 2>&1 | Out-String) | ConvertFrom-Json; $j.data.result...`
- 长输出落盘备查：`... | Out-File -Encoding utf8 _research/cli_docs/xxx.json`。
- 不要用 `&&` 假设 PowerShell 5；本环境是 pwsh 7 可以，但用 `;` / 分开调用更稳。
- 中文参数在 PowerShell 里正常，但 JSON 文件一律写 UTF-8（无 BOM）。