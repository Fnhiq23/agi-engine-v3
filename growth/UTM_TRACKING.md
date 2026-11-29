# AGI Engine · UTM 参数规范与官网归因对照

> 适用对象：创始人本人。配套发布弹药见 `deliverables/DEL-020-全球免费流量弹药与UTM归因.md`。
> 本文只描述**当前代码里真实发生的事**，并给出一套可执行的参数规范。示例中的数字均为结构演示，**不是真实数据，也不构成任何流量或收入承诺**。

---

## 0. 先说结论（最重要的一条）

**当前官网不解析 `utm_*` 参数。** `index.html` 的 `srcInfo()` 只读取 URL 上的 `src`、`ref`，`sid()` 只从 `sessionStorage` 读取会话 ID。因此今天在链接里加 `utm_source=...` 是**无害但无效**的——它不会进入任何上报字段。

所以本文的规范是：

1. **把 UTM 当作"逻辑分类法"**（四个维度便于你规划活动）；
2. **把值镜像到官网真正读取的 `src` / `ref` 参数里**，才会被记录；
3. 保留完整 `utm_*` 作为可选项，仅为平台习惯与未来兼容（升级后才有机会被读到，见第 7 节）。

如果你只想记住一句话：**`utm_source → src`，`utm_campaign + utm_content → ref`，`utm_medium` 目前没有落地字段。**

---

## 1. 代码事实核对（当前实现）

| 参数 | 读取位置 | 清洗规则 | 持久化 | 进入上报的字段 | 备注 |
|---|---|---|---|---|---|
| `src` | `index.html` → `srcInfo()` | 转小写；仅保留 `[a-z0-9-]`；截断 ≤ 32 字符；缺省为 `direct` | 非 `direct` 时写入 `localStorage.agi_site_src` | `channel = ss \|\| src \|\| 'direct'`，同时写入 `data.sourceRaw = src` | `ss` 是 localStorage 里的 sticky 值，形成**首触归因** |
| `ref` | `index.html` → `srcInfo()` | 转大写；仅保留 `[A-Z0-9-]`；截断 ≤ 16 字符；缺省为空 | 写入 `localStorage.agi_ref_by = {code, ts}` | `data.refCode = sr \|\| ref`，其中 `sr` 是 sticky 的 ref code | **不校验 `AGI-` 前缀**，任何合规格式都会被记为 refCode |
| `sid` | `index.html` → `sid()` | 生成 `s_` + 8 位 base36；只从 `sessionStorage.agi_site_sid` 读，**不从 URL 读** | `sessionStorage` | `clientId` 与 `data.sid` | `decorateLinks()` 会把 `sid` 透传到 `app.html` 链接；它**不是** UTM 维度 |
| `utm_*` | 无 | 无 | 无 | 无 | 当前完全被忽略 |
| URL 上的 `sid` | 不被 `srcInfo()` 使用 | — | — | — | 仅用于官网 → 应用的会话延续 |

上报目标（`index.html` 常量）：`POST <SITE_BACKEND>/api/event?sharecode=S4XAXZRX4F`，body 形如：

```json
{
  "type": "site_view",
  "surface": "site",
  "clientId": "s_xxxxxxxx",
  "channel": "hn",
  "data": {
    "page": "index.html",
    "lang": "en",
    "sid": "s_xxxxxxxx",
    "sourceRaw": "hn",
    "refCode": "HN-POST-01"
  }
}
```

服务端 `server/server.js` 的 `/api/event`：只接受白名单事件类型；`data` 最多取 16 个键，键名 ≤ 32 字符，值只保留字符串/数字/布尔并截断到 64 字符；`channel` 截断到 32 字符后存入 `db.events[]`。**不上传、不存储用户记忆内容**。

---

## 2. UTM 参数规范（逻辑层）

| 维度 | 允许值 / 格式 | 说明 |
|---|---|---|
| `utm_source` | `direct` \| `organic` \| `hn` \| `reddit` \| `producthunt` \| `github` \| `directory` \| `x` \| `wechat` \| `newsletter` \| `referral` | 小写字母、数字、连字符，≤ 32 字符。**这是唯一真正进入 `site.byChannel` 的维度**，所以取值必须少而稳定，不要一条链接一个值 |
| `utm_medium` | `post` \| `comment` \| `launch` \| `readme` \| `listing` \| `email` \| `social` \| `organic` | **当前没有落地字段**；约定写进 `ref` 的前缀，并同步记入你的本地台账 |
| `utm_campaign` | 如 `launch2026q4`、`privacyweek` | 进 `ref`，受 16 字符上限约束，需进一步压缩成代号 |
| `utm_content` | 如 `showhn`、`privacy`、`local`、`side`、`ph`、`alt` | 进 `ref` 的后缀，标识同一渠道内的不同帖子/位置 |

### `ref` 编码规则（把 campaign + content 压进 16 字符）

格式：`[来源]-[位置/活动]-[序号]`，大写字母、数字、连字符，**总长 ≤ 16**。

| 渠道 | ref 示例 | 长度 | 含义 |
|---|---|---|---|
| Show HN | `HN-POST-01` | 10 | HN 主帖第 1 版 |
| Reddit r/privacy | `RD-PRIV-01` | 10 | Reddit 隐私版主帖 |
| Reddit r/LocalLLaMA | `RD-LOCAL-01` | 11 | Reddit 本地模型版 |
| Reddit r/SideProject | `RD-SIDE-01` | 10 | Reddit SideProject 版 |
| Product Hunt | `PH-LAUNCH` | 9 | PH 发布日 |
| GitHub README | `GH-README` | 9 | 仓库 README 入口 |
| 目录站 | `DIR-ALT` | 7 | AlternativeTo 条目 |

**注意**：`ref` 同时也是联盟推荐码的载体（格式 `AGI-XXXXXX`）。服务端 `recordCommission()` 只在 code 存在于 `db.referrals` 且状态为 ACTIVE 时才计佣金——上面的活动码不会匹配任何推荐码，**不会产生分润，是安全的**。但为避免将来混淆，**活动码不要用 `AGI-` 前缀**。

---

## 3. UTM → 官网参数 → 上报字段 → 报表字段 映射表

| UTM 维度 | 镜像到官网参数 | 官网读取后写入 | `/api/report` 中的呈现 | 能否按此维度看效果 |
|---|---|---|---|---|
| `utm_source` | `src` | `channel`（sticky）、`data.sourceRaw` | `channels`、`site.byChannel` 的 key | **可以**，这是主维度 |
| `utm_medium` | 无原生槽位 → 编入 `ref` 前缀 | `data.refCode` 的一部分 | 没有聚合字段；只在每条事件的 `data.refCode` 里 | 只能靠台账/原始数据分析 |
| `utm_campaign` | `ref` | `data.refCode` | 同上，无聚合 | 同上 |
| `utm_content` | `ref` | `data.refCode` | 同上，无聚合 | 同上 |
| （无对应 UTM） | `sid` | `clientId`、`data.sid` | `site.uniqueVisitors` 用 `clientId` 去重 | 用于去重，不是渠道维度 |

**必须接受的三个限制**：
1. `refCode` 被记录在每条事件的 `data` 里，但 `/api/report` **没有按 ref 汇总的字段**，当前也没有列出原始事件的公开接口。要看活动级明细，只能读服务端 JSON 库或未来扩展报表。
2. `site.byChannel` 数的是**事件数**（view + 各类点击之和），不是访客数；`site.uniqueVisitors` 是全局去重访客，且没有按渠道拆分。**不要把 `byChannel.hn = 12` 说成"HN 来了 12 个访客"**。
3. 付款记录的 `channel` 来自 PayPal webhook 载荷（`res0.channel || 'direct'`），通常不会带上我们链接里的 `src`，所以**顶层 `channels` 里的付款几乎都落在 `direct`**。不要用报表里的渠道付款数判断哪个渠道赚钱。

---

## 4. 可直接复制的链接示例

基础 URL：`https://fnhiq23.github.io/agi-engine-v3/`

| 渠道 | 链接 | 预期 `site.byChannel` key | 预期 `data.refCode` |
|---|---|---|---|
| Show HN | `https://fnhiq23.github.io/agi-engine-v3/?src=hn&ref=HN-POST-01` | `hn` | `HN-POST-01` |
| Reddit r/privacy | `https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-PRIV-01` | `reddit` | `RD-PRIV-01` |
| Reddit r/LocalLLaMA | `https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-LOCAL-01` | `reddit` | `RD-LOCAL-01` |
| Reddit r/SideProject | `https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-SIDE-01` | `reddit` | `RD-SIDE-01` |
| Product Hunt | `https://fnhiq23.github.io/agi-engine-v3/?src=producthunt&ref=PH-LAUNCH` | `producthunt` | `PH-LAUNCH` |
| GitHub README | `https://fnhiq23.github.io/agi-engine-v3/?src=github&ref=GH-README` | `github` | `GH-README` |
| 目录站 | `https://fnhiq23.github.io/agi-engine-v3/?src=directory&ref=DIR-ALT` | `directory` | `DIR-ALT` |

**带完整 UTM 的可选版本**（utm_* 当前被忽略，仅为未来兼容保留）：

```
https://fnhiq23.github.io/agi-engine-v3/?src=hn&ref=HN-POST-01&utm_source=hn&utm_medium=post&utm_campaign=launch2026q4&utm_content=showhn
```

规则补充：
- 写进 HTML `href` 时，`&` 应写成 `&amp;`；写进 Markdown 普通文本链接则可直接用 `&`。
- 不要在公开链接里放 `sid`——它是每个访客自己的会话 ID，放进公开链接既无归因价值，也会污染样本。
- 同一渠道的不同帖子**共用同一个 `src`，用 `ref` 区分**，这样 `byChannel` 不会被切碎。

---

## 5. 数据如何呈现到 `/api/report` 的 `site.byChannel`

完整链路：

1. 访客点击带 `src`/`ref` 的链接到达官网。
2. `srcInfo()` 清洗参数：把 `src` 写入 `localStorage.agi_site_src`（sticky 首触），把 `ref` 写入 `localStorage.agi_ref_by = {code, ts}`；返回 `{src, ref, ss, sr}`。
3. `trackSite()` 上报：`channel = ss || src || 'direct'`，`data` 含 `sourceRaw`、`refCode`、`sid`、`page`、`lang`。
4. `/api/event` 校验白名单、清洗后把事件存入 `db.events[]`，每条都带 `channel` 和 `surface`。
5. `buildReport()` 汇总：
   - `channels`（顶层）：遍历**所有事件 + 已验证付款**，按 `channel` 计数。
   - `site.byChannel`：只取官网 surface 的事件（`site_view`、`hero_cta_view`、`hero_cta_click`、`pricing_view`、`faq_expand`、`policy_link_click`、`outbound_paypal_click`、`site_to_app_click`），按 `channel` 计数。
6. `/api/report` 输出；`server/public/dashboard.html` 展示 `channels`，`server/daily_report_email.py` 把 `channels` 与 `site.byChannel` 都写进每日邮件。

报表结构示例（**字段示意，非真实数据**）：

```json
{
  "source": "server-verified-data",
  "channels": { "hn": 14, "reddit": 9, "producthunt": 6, "direct": 21 },
  "site": {
    "views": 30,
    "heroCtaClicks": 7,
    "toAppClicks": 5,
    "uniqueVisitors": 24,
    "byChannel": { "hn": 12, "reddit": 9, "producthunt": 6, "direct": 3 }
  }
}
```

`channels` 与 `site.byChannel` 的差异：前者含 App 侧事件和付款，后者只含官网事件；因此两者数值不会相等，**不要混用**。

### 首触（sticky）效应，必须知道

`srcInfo()` 一旦看到非 `direct` 的 `src`，就会把它存进 localStorage。此后同一浏览器访问官网的其他页面（不带任何参数）仍会被算作该渠道。含义：

- 好处：用户从 HN 进来后浏览 5 个页面，5 个页面都归到 `hn`。
- 代价：想测试一个新渠道，必须用**干净的无痕窗口或清掉 localStorage**，否则被测渠道会被旧的首触值吞掉。
- 同一访客第二次从别的渠道进来，`ss`（localStorage 首触）优先于本次 `src`，所以报表体现的是**首次来源**，不是"最后一次点击"。

---

## 6. 创始人验证 SOP（发布后照做）

1. 开一个**全新的无痕窗口**（或先清 `agi_site_src` / `agi_ref_by`），打开带参数的链接。
2. 浏览器 DevTools → Network，确认有 `POST .../api/event?sharecode=S4XAXZRX4F` 且返回 200；检查 body 的 `channel`、`data.sourceRaw`、`data.refCode` 是否与第 4 节预期一致。
3. 点一次"免费使用"主 CTA，确认出现 `hero_cta_click` / `site_to_app_click`（同时计入主 CTA 漏斗）。
4. 次日在 `/api/report`（或 dashboard、每日邮件）抄下 `channels` 与 `site.byChannel` 对应 key 的数值，连同 `site.heroCtaClicks`、`site.toAppClicks`。
5. 记入台账：`发布日期 | 渠道 | sub/位置 | 完整链接 | refCode | byChannel 事件数 | CTA 数 | 真实评论原话`。对照 `DEL-020` 第 5 节判据做继续/降级决策。

**测试纪律**：不要用日常浏览器反复点自己的链接当"真实流量"；测试数据要标注并在判断时剔除。不要在公开帖子中放测试链接的不同参数版本，会造成归因混乱。

---

## 7. 与 DEL-015 提案的兼容性提醒（尚未落地的代码，不要当现状）

`deliverables/DEL-015-官网KPI与数据体系.md` 第 4.2 节提出过升级方案：解析 `utm_source`、用白名单 `CHANNELS = ['direct','organic','producthunt','hn','wechat','reddit','x','referral','newsletter']` 归一化 `src`、并把 `ref` 限定为 `/^AGI-[A-Z0-9]{3,}$/`。**这些当前代码里还没有**。届时会出现两个兼容缺口，实施时要一并处理：

1. 白名单里没有 `github`、`directory`，本文件第 4 节的这两类链接会被归一化为 `direct`。**实施时请把 `github`、`directory` 加进白名单**，否则 GitHub README 与目录站的长尾贡献会消失。
2. 若 `ref` 被限定为 `AGI-` 前缀，本文件的活动码（`HN-POST-01` 等）会被丢弃。请为活动码单独保留通道（例如新增 `data.campaign` 字段，或允许非 `AGI-` 前缀的专用活动码），不要复用推荐码校验逻辑。

在升级完成之前，**以 `src`/`ref` 为唯一可信的归因入口**；完整 `utm_*` 只是写给未来的兼容预留。

---

## 8. 本规范禁止事项

- 不编造 `src` 值来"制造渠道"，不刷事件、不重复自点。
- 不把活动码写成 `AGI-` 开头的推荐码格式。
- 不指望 `utm_*` 现在生效，也不要因为"报表里没有 utm 维度"就以为埋点坏了——按第 6 节验证 `src`/`ref` 即可。
- 不把 `site.byChannel` 当访客数或收入数；不把 `channels` 里的付款当渠道成交证据。
- 不在公开链接里放 `sid`，不替别人编造会话 ID。
