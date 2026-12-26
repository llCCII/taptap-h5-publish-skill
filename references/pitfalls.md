# 踩坑清单（实测 20+ 条）

按阶段排列。“实测”= 本次真的撞过；“已知”= 文档/社区提到但本次没亲自踩。

## A. 工具与登录

1. **MCP 的 `upload_h5_game` 已弃用**：调用会返回 400 + 迁移提示，转去用官方 CLI `taptap-cli upload-h5-package`（实测）。
2. **`npx skills add taptap/cli` 拉 GitHub 会失败**（网络/克隆问题）；不需要装——`taptap-cli skills read <name>` 直接读内置技能正文（实测）。
3. **CLI 的所有文件参数必须在当前工作目录内**：绝对路径、`..`、指向 cwd 外的符号链接都会被拒；把素材都放到项目目录（如 `_research/store/`）再传（实测，upload-video --help 也明确写了）。
4. **设备码登录要用户本人点**：`auth login --no-wait --json` 拿 `verification_url` 给用户；用户说“扫完了”后带 `--device-code/--expires-at-unix/--interval-seconds` 续跑。授权链接过期就重新发起。不要问用户要密码，也不要保存 device code。
5. **不打印 token/凭证**，不把凭证写进仓库。

## B. 幂等键 / dry-run / 读回

6. **一意图一键**：`--dry-run` 与 `--yes` 必须同一个 `--idempotency-key`；新的操作换新 key。重试复用原 key，不要偷偷换 key 重放。
7. **`--dry-run` 成功 ≠ 已写入**：一定要真 `--yes` 再读回。
8. **`save-changes` 要看 `stale: []`**：`updated_fields` 有目标字段且 stale 为空才算成功；stale 非空要重读模块（可能 revision 变了）重新构造，别强写。
9. **读回要读模块**：`get-module` 的 `current_value.url` 等于你上传的新 url 才算写进去了（实测读回才发现很多“以为写了”）。
10. **`expected` 用最新 `current_value`**：首次写空字段用 `null`；图片字段的 `expected` 就是那个 `{url, info}` 对象；草稿重建（create-draft）后 revision 全变，旧 expected 全部作废。

## C. 字段 / 素材

11. **图片必须带完整 5 项 `info`**（format/width/height/size/image_ave.rgb），只能复制 `upload` 返回值；手写 `rgb: "0xe00000"` 这种字符串格式没问题，但写 `e00000`/`true`/中文都会 400（实测规则）。
12. **视频字段写数字 `videoId`**，不是 URL、不是字符串（实测 `gameplay_demo_video: 6359018`）。
13. **`trailer` 与 `gameplay_demo_video` 不能用同一个 videoId**（文档规则）。
14. **动态必填**：改「正式上线」后预检新冒出 `gameplay_demo_video`（必填）+ `square_promo_image`（必填）。改完分发状态马上重跑 `precheck-review`（实测）。
15. **`platform-status` 没有 `app platform-status` 子命令**（实测报 unknown subcommand）；要 `app get-module --data '{"module_id":"platform-status"}'`。
16. **`get-version` 入参是 `{"version":"V-20261226"}`**（版本名字符串），不是 version_id 数字（实测）。
17. **`submit-review` 只能传 `release_schedule`**，不要塞 version_id（实测）。
18. **读回 version 状态**：提交后 `list-versions` 的 `list[]` 同时可能包含 online 和 reviewing 两条；按 `version` 区分，不要看第一条就报。

## D. 资质与广告

19. **未认证开发者 → `SUBMIT_ELIGIBILITY` 阻塞**；必须用户去网页做「成为认证开发者」（个人实名 1–2 工作日）+ 激励计划签约 + 收款信息 + 点「开通广告变现」。CLI 无法代办（实测）。
20. **`miniapp_ad_enabled` 在广告变现未开通前没有 `"true"` 选项**；开通后 save-changes 设 true 并读回。
21. **资质 snapshot 一次一用**：`get-assessment` → save-draft → 再 `get-assessment`（新 snapshot）→ submit；拿旧 snapshot submit 会失败。
22. **隐私声明用独立快照**：`get-privacy-progress` 的 snapshot，不是 `get-assessment` 的（两套快照别混）。
23. **广告 `show()` reject 要 retry**：H5 激励视频素材可能没加载完，`show()` reject 时 `load()` 再 `show()` 一次；`isEnded` 才发奖。`assets/ad-bridge.js` 已封装并带 Playwright 自测（实测 6 项断言 ALL PASS）。
24. **小游戏备案**：不用手工；系统在「提审且开启广告」时自动发起（CLI/文档说明）。

## E. 录屏 / 宣传图

25. **Playwright 录出来的是 webm**；Playwright 自带 ffmpeg 没有 mp4 muxer / libx264，不能转 mp4。用系统 ffmpeg 或 `imageio-ffmpeg` 的 ffmpeg：`-c:v libx264 -crf 22 -pix_fmt yuv420p -movflags +faststart -an`（实测）。
26. **ffmpeg 抽帧 `-ss` 要放在 `-i` 前面**（实测）。
27. **录屏 5 秒定生死**：前 5 秒内必须出现核心玩法并持续 ≥10s，总时长 ≥15s；不要有人声/字幕/画中画/手机 UI（实测规则，39.4s 成片过检）。
28. **宣传图额外文案会被预检点名**：只保留完整游戏标题（实测）。
29. **宣传图不能“默认粗体+纯色”**：艺术字 + 立体/渐变/描边 + 与插画融合（实测审核原文）。
30. **方图/横幅别贴边**：要 ≥40px 安全边距，实测模板留到 ~88px 更稳；字太长会溢出，模板会打印 bbox 警告（实测）。
31. **字体版权**：用了得意黑（OFL 可商用），不要随手用微软雅黑/方正等商业字体做商用宣传图（本次图标/宣传图里的系统字其实是风险点，正式发品建议统一 OFL 字体）。

## F. 平台行为

32. **线上版本只读**：`+readiness` 显示 `lifecycle: online` / `submission.state: read_only`；改资料先 `create-draft`（实测）。
33. **过审后状态可能是「已上线（素材待优化）」**：`status` 仍是 `online`，但 `status_label` 带后缀、`status_reason` 是审核原文；不要当成失败，也不要忽略（实测）。
34. **审核中的版本不能再次 submit**：会失败；想改只能 `withdraw-review` 回 draft（不可逆，慎用）。
35. **`app.publish-now` / `cancel-pending-release` 等**是给 scheduled/manual 流程用的；immediate 用不到（文档）。
36. **别在预检出现 advisory 时硬提**：宣传图 advisory 很可能过审后变成「素材待优化」的返工（实测）。
37. **PowerShell 解析 JSON**：CLI 输出是 UTF-8；`Out-File -Encoding utf8` 落盘，`ConvertFrom-Json` 之前先 `| Out-String`。
38. **参数里的 JSON**：`--data '{"release_schedule":{"kind":"immediate"}}'` 单引号包住；长 JSON 写文件 `--data @file.json`。
39. **路径含中文/空格**：把命令包在引号里；素材最好英文文件名，减少上传/转码环节的意外。
40. **别把“过审/上线”说得太早**：只有 `get-version` 返回 `status=online` 且 `last_event=published`/`review_approved`（或 list-versions 显示 online）才报上线；`reviewing` 只能报“已提交，等审核”。