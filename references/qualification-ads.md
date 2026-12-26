# 资质、适龄、隐私与激励视频广告

> 来源：2026-12-26~27 实测。资质写操作都跟 `snapshot` 绑定，读完 → 马上用该 snapshot 保存/提交；不要跨轮复用旧 snapshot。

## 1. 需要开发者本人先做的（CLI 做不了）

| 事项 | 在哪里做 | 影响 |
|---|---|---|
| 开发者认证（个人实名：姓名/地址/身份证正反面/手机邮箱，审核约 2 个工作日） | 开发者中心 → 厂商设置 → 成为认证开发者 | 未认证 → 提审资格阻塞 `SUBMIT_ELIGIBILITY`；广告变现也无法开通 |
| 激励计划签约 | 开发者中心 → 广告变现 → 激励计划 | 广告变现「待签约」 |
| 收款信息 / 财务主体 | 开发者中心 → 财务 | 收款信息未过审则不能点「开通广告变现」 |
| 开通广告变现 | 网页：`https://developer.taptap.cn/forge/<DEV>/app/<APP>/operation/ad-monetization`（或开发者中心 → 广告变现） | 开通后 `package` 模块 `miniapp_ad_enabled` 才出现 `true` 选项 |

以上只能引导用户本人去点；完成后用 CLI 读回：`qualification get-assessment --json` 看 `assessment.submission_eligibility` 是否 `eligible`，`development integrate ads --check` 看广告状态。

## 2. 资质快照与三条声明

```bash
taptap-cli qualification get-assessment --json --app-id <APP> --dev-id <DEV>
taptap-cli qualification get-privacy-progress --app-id <APP> --dev-id <DEV> --json
```

`get-assessment` 返回 `data.result.snapshot` + `assessment.requirements[]`（每条 requirement 是否 required/optional 与状态）。实测最终三项 `approved`：

### 2.1 AI 接入声明 + 基础判断事实（`qualification save-draft` → `qualification submit`）

`qual_ai_draft.json`（示例值对应「纯单机、无内购、无 AI 内容、无 IP 授权、目标是上线」）：

```json
{
  "expected_snapshot": "<get-assessment 返回的 snapshot>",
  "app_features": {
    "is_internet_required": false,
    "has_in_app_purchase": false,
    "has_ai_content": false,
    "has_ip_authorization": false,
    "release_intent": "launch"
  },
  "qualification": {
    "qualification_type": "ai-declaration",
    "aigc_qualification": { "provide_aigc_service": false, "package_types": [], "proof_files": [] }
  }
}
```

```bash
taptap-cli qualification save-draft --app-id <APP> --dev-id <DEV> --data @qual_ai_draft.json --idempotency-key qual-ai-<app>-r1 --dry-run
taptap-cli qualification save-draft --app-id <APP> --dev-id <DEV> --data @qual_ai_draft.json --idempotency-key qual-ai-<app>-r1 --yes
# 读回新 snapshot 再 submit
taptap-cli qualification submit --app-id <APP> --dev-id <DEV> --data '{"qualification_type":"ai-declaration","expected_snapshot":"<新 snapshot>"}' --idempotency-key qual-ai-submit-<app>-r1 --yes
```

⚠️ 这几个 `app_features` 必须**如实**：游戏真的不联网/无内购/无 AI 才填 false；如果游戏里有生成式 AI 功能，必须按平台要求声明，别为了过审乱填。

### 2.2 隐私声明：不处理个人信息（H5 纯本地存档适用）

实测流程（用独立隐私快照，不用资质总快照）：

```bash
taptap-cli qualification get-privacy-progress --app-id <APP> --dev-id <DEV> --json   # 取 snapshot
# 保存草稿
taptap-cli qualification save-mini-app-no-processing-draft --app-id <APP> --dev-id <DEV> --data '{"confirm_no_processing":true,"expected_snapshot":"<隐私 snapshot>"}' --idempotency-key priv-np-<app>-r1 --yes
taptap-cli qualification get-privacy-progress --app-id <APP> --dev-id <DEV> --json   # 取新 snapshot
taptap-cli qualification submit-privacy-review --app-id <APP> --dev-id <DEV> --data '{"expected_snapshot":"<新 snapshot>"}' --idempotency-key priv-submit-<app>-r1 --yes
```

结果：`review_state=approved`、`effective_state=no_processing`。前置条件：游戏/其接入的第三方服务确实不收集个人信息（localStorage 本地存档、无统计 SDK、无登录、无联网 → 可以这么声明）。

### 2.3 适龄分级

```bash
# save 后读回快照再 submit
taptap-cli qualification save-age-grade --app-id <APP> --dev-id <DEV> --data '{"age_grade":12,"expected_snapshot":"<snapshot>"}' --idempotency-key qual-age-<app>-r1 --yes
taptap-cli qualification submit-age-grade --app-id <APP> --dev-id <DEV> --data '{"expected_snapshot":"<新 snapshot>"}' --idempotency-key qual-age-submit-<app>-r1 --yes
```

实测 12+ 直接通过。若你的 CLI 版本里子命令名带 `-qualification` 后缀（如 `save-age-grade-qualification`），以 `taptap-cli qualification --help` 为准。

## 3. 小游戏广告（激励视频）

### 3.1 开通 & 选择

1. 用户网页端「开通广告变现」完成后读：

```bash
taptap-cli development integrate ads --check --app-id <APP> --dev-id <DEV>
```

实测返回：`status: active`；`ad_spaces: [{screen_orientation:0, space_id:"1065044"}, {screen_orientation:1, space_id:"1065042"}]`；`selected_space_id: 1065042`（竖屏）。

2. 在 `package` 模块把 `miniapp_ad_enabled` 设为 `true`（先 `get-module` 读 `current_value`/`options`，确认 `options` 已含 `"true"`）：

```json
{"changes":[{"field_id":"miniapp_ad_enabled","expected":null,"value":true}]}
```

3. 读回 `get-module --data '{"module_id":"package"}'` 确认 `current_value: "true"`。之后预检/提审时会校验广告选择，不再报 `MINIAPP_AD_CHOICE_REQUIRED`。

> 实测经验：**先开通广告 & 设好 `miniapp_ad_enabled=true` 再提审**，否则预检会拦「小游戏广告未选择」。小游戏备案由系统在「提审且开启广告」时自动发起，不需要手工操作。

### 3.2 H5 侧代码：官方激励视频 API

H5 小游戏用 `window.tap.createRewardedVideoAd({})`（**不需要 adUnitId**，返回全局单例）。直接复用 `assets/ad-bridge.js`（实测 6 项断言全过）：

```html
<script src="js/ad-bridge.js"></script>
<script src="js/ads.js"></script>
```

对外契约：`window.TapRewardedBridge.show(tag) => Promise<boolean>`

- 只有 `onClose(res => res.isEnded === true)` 才 resolve `true`（发奖）；中途关闭、`onError`、重试失败都 resolve `false`；
- `show()` 被 reject（素材没加载好）时自动 `load()` 重试一次，再 `show()`；
- 普通浏览器没有 `window.tap` → `TapRewardedBridge = null`，游戏侧自动降级为本地模拟广告（方便调试）。
- 不要只用 `show()` 的 Promise 当成“看完了”：**发奖依据只能是 `isEnded`**。

### 3.3 自测脚本

```bash
# 在已装 playwright-core 的目录下运行；不传路径默认测 assets/ad-bridge.js
node assets/ad-bridge.test.mjs --chrome <chrome.exe>
```

实测输出：`no-tap: null`、`ended -> true`、`cancelled -> false`、`error -> false`、`show reject once -> load + retry -> true` → `SUMMARY: ALL PASS`。

### 3.4 广告位怎么设计（本次案例，可参考）

6 个全自愿激励视频位，玩家不看也能完整通关：

| 位置 | 触发点 | 奖励 |
|---|---|---|
| 冰美式 | 主界面精力卡 | 精力 +2（每周 1 次） |
| 贵人相助 | 主界面精力卡 | 领导好感 +12（每周 1 次） |
| 工资翻倍 | 周结算弹窗 | 周薪再发一份（每周 1 次） |
| 时光倒流 | 事件结果页 | 撤销本次选择（每周 1 次） |
| 劳动仲裁 | 失败/被裁结局页 | 复活继续本局（每局 1 次） |
| 每日开工红包 | 标题页/菜单 | +¥688（每日 1 次） |

实现守则：每个广告位要防重复点击（`pending` 锁 + 发奖前判 `isEnded`）；不自动弹广告；失败/中途关掉不扣次数、不发奖。