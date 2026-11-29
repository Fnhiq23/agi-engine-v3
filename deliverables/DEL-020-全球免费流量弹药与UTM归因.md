DEL-020 · 专员C·全球流量增长官

# 全球免费流量弹药与 UTM 归因（可粘贴发布版）

> **文件性质**：这是"弹药"——角度、文案模板、判据、红线。它不代替你发布，不承诺任何流量/注册/收入数字，不提供任何违规增长建议。
> **发布主体**：所有外部平台的发布**必须创始人本人用自己的账号执行、AI 不代发**（原因见第 3 节）。文案中的"作者披露句"是强制组成部分，不是可选项。
> **配套文件**：链接参数与归因口径见 `growth/UTM_TRACKING.md`。本文件中的示例链接均按该文件规范生成。

---

## 0. 情报基线（写作依据，均为定性参考，不是预测）

| 渠道 | 已掌握的真实情报 | 对本文件的约束 |
|---|---|---|
| Show HN | 2025 年约 28,302 篇，中位数仅 2 分，50 分进前 6%；48 小时后约 92% 影响结束；标题用 "AI wrapper" 已失效；奖励真实作品 + 诚恳技术回复；**必须披露身份** | 不追票数；标题走具体技术事实；48h 窗口内集中回复；先写已知限制 |
| Reddit | 64 个 sub 中 34% 明禁自推广、23% 限 9:1；r/SideProject 欢迎；r/Entrepreneur 禁自推广；r/webdev、r/programming 重罚；**必须披露"我做的这个"**；诱导投票可致域名全站封禁 | 按 sub 分别写角度；求批评而非卖产品；绝不提 upvote |
| Product Hunt | 2025–26 显著缩水，平均 50–800 注册（定性参考）；价值在反链 / 信任徽章 / 邮件收集，不在"一炮而红" | 不写"冲榜"话术；重点放首评 + 邮箱收集 + 外链沉淀 |
| 竞品定价 | AnythingLLM 云 $50/月起、Mem0 $19–249/月、Khoj 自托管免费（AGPL）、Limitless $19–49/月 | 我们 $100/年 ≈ $8.3/月属中低价位；只讲价位事实，不写"最便宜" |
| 市场信号 | 2025 年 "Private AI" 搜索同比约增一个数量级（绝对值小）；"Data & Privacy" 焦虑搜索 +325%（相对指数）；a16z 称仅 4.5% 美国消费者为 AI 付费 | 只当定性方向，不当流量或转化预测；不写"市场爆发" |
| 我们的真实差异 | 浏览器本地运行、AES-256-GCM 本地加密、零记忆上传、BYOK（自带 Key 直连供应商）、单文件 PWA、14 语言、免费层可用、Pro $100/年或 $15/月、PayPal 收款 | 每个角度都必须落到这几点中的至少两点；不蹭区块链/链上概念（README 已把旧宣传改为 "Local AES-256 Encryption"） |

**统一事实句（所有渠道复用，避免各平台说法不一致）**：
> 一个在浏览器里运行的单文件 PWA，把记忆存在你自己的设备上并用 AES-256-GCM 加密；API Key 由你自带（BYOK），我们既看不到你的口令，也没有存放你记忆的服务端。

---

## 1. 五个渠道的差异化发布角度

角度的共同原则：**从"隐私焦虑的具体场景"切入，而不是从"我又做了个 AI 工具"切入**。每个角度都写明它靠哪个真实差异点站住。

### 1.1 Show HN — 角度：「可被审计的本地加密实现」

- **切入场景**：HN 读者会点开代码看实现。别人讲"我们很重视隐私"，我们直接讲数据在哪、口令在哪、服务端有什么。
- **真实差异点组合**：AES-256-GCM（Web Crypto，浏览器内完成）+ 零上传 + BYOK（无中转）+ 单文件可自查。
- **姿态**：先给结论，再给限制；把"口令丢失不可恢复"主动写出来。技术质疑用技术回答，不辩解、不营销。
- **反差卖点**：没有链上存储、没有代币、没有"AI wrapper"——只有本地文件和一个能让你自己验证的加密流程。
- **不要写**：用户数、收入、"改变世界"、融资、蹭大厂名。

### 1.2 Reddit — 按 sub 拆角度（不要一稿多发）

| Sub | 角度（优先顺序） | 真实差异点组合 | 姿态 |
|---|---|---|---|
| **r/privacy**（主） | 「不想把私人笔记交给云端 AI 的人，可以自己带 Key」 | 零上传 + 本地加密 + BYOK：记忆不离开浏览器，Key 不经过我们 | 求批评："Where does this still leak / what did I miss?" |
| **r/LocalLLaMA / r/selfhosted** | 「一个不需要你部署后端的本地优先记忆层」 | BYOK + 单文件 PWA + 数据只在本机；诚实说明"没有服务端可自托管，因为是纯浏览器" | 工程讨论：localStorage 配额、导入导出、端到端边界 |
| **r/SideProject** | 「一个人零预算做的单文件 PWA，14 语言，我是怎么做的」 | 单文件 PWA + 14 语言 + 真实加密实现 | Builder 故事 + 明确披露作者身份与收入 0 |
| **r/Entrepreneur / r/webdev / r/programming** | **不发布**：前者禁自推广，后两者重罚自推 | — | 仅在被问到时以"我是作者"身份技术性回答，不主动发帖 |

### 1.3 Product Hunt — 角度：「第一款把 Key 还给你的本地加密 AI 记忆 PWA」

- **切入场景**：PH 用户看的是"这个东西能不能装、能不能立刻试、信不信得过"。
- **真实差异点组合**：BYOK（不托管你的模型密钥）+ 本地加密 + 可安装 PWA + 14 语言 + 免费层。
- **价值锚点**（按情报）：反链、信任徽章、邮件收集；不把注册数当成功指标。
- **姿态**：Maker 首评披露身份 + 讲一个具体设计取舍（为什么选择不存 Key），并邀请真实问题。

### 1.4 GitHub Trending — 角度：「把 README 做成信任中枢」

- **现实**：Trending 是算法结果，**不能投稿、不能刷星**。我们能做的是把仓库做到"值得被 star"，然后等自然发现。
- **真实差异点组合**：可读的加密实现说明 + 威胁模型（什么没保护）+ 单文件架构 + 分层开源路线。
- **载体**：README 首屏 + 一个 Release Notes；这两处是外部流量落地后最可能被读到的页面。
- **不要写**："求 star"、"star 一下我就更新"、互刷群。

### 1.5 垂直目录（AlternativeTo / Slant / SaaSHub / TAAFT / AI 工具目录）

- **切入场景**：长尾查询 `alternative to X`、`best private AI assistant`、privacy-first AI notes。目录条目是长期资产，不是当日流量。
- **真实差异点组合**：分类放 "Privacy-first / Local AI Assistant" 而非 "ChatGPT wrapper"；描述里写清 AES-256-GCM + BYOK + 零上传 + 免费层 + 中低价位。
- **统一摘要**：所有目录用**同一句英文摘要**（避免事实漂移），只在字数限制处裁剪。
- **姿态**：Developer/Maker 字段填创始人本人，披露身份。

---

## 2. 可直接粘贴的发布文案模板

> 方括号 `[...]` 内为需你填写/核对的占位符。每段模板都含**强制身份披露句**。发布链接按 `growth/UTM_TRACKING.md` 生成，示例见第 2.6 节。

### 2.1 Show HN

**【发布主体：创始人本人 HN 账号 · AI 不代发】**

**标题（三选一，均符合 Show HN 前缀且不含 "AI wrapper"）**
1. `Show HN: AGI Engine – browser-only AI memory, AES-256-GCM and BYOK`
2. `Show HN: A single-file PWA that keeps your AI memories encrypted on your device`
3. `Show HN: I built a local-first memory PWA that never holds your model API key`

**正文**
```
我是这个项目的作者。个人独立开发，零预算，目前收入为 0；没有代币、没有链上存储、没有团队或融资背景。

它是什么：一个在浏览器本地运行的单文件 PWA。对话与记忆保存在你自己设备的 localStorage 里，用 Web Crypto 的 AES-256-GCM 加密；解锁口令只在本地使用，不上传、不经过我的服务器。

为什么做：我不想把私人笔记交给云端 AI 服务，也不想让第三方替我保管模型 API Key。所以它采用 BYOK——Key 存在你本地，由你的浏览器直接连你选择的模型供应商；我这边既没有你的 Key，也没有能读取你记忆的服务端。

几个具体事实：
- 零上传：没有把记忆发到任何后端的接口；数据只在你浏览器里。
- 本地加密：AES-256-GCM，口令丢失则数据无法恢复（这是加密的正常代价，不是 bug）。
- 单文件 PWA：可安装、14 种语言，免费层可用。
- 定价：Pro $100/年 或 $15/月，PayPal 收款。同类中 AnythingLLM 云 $50/月起、Mem0 $19–249/月，我们属中低价位；目前还没有收入。

已知限制（先说清楚）：
- 数据受浏览器 localStorage 配额约束，不是无限存储。
- 没有云同步；换设备要靠导出/导入加密备份。
- 加密保护的是"落盘数据"，浏览器已解锁会话内的数据对页面脚本可见。
- BYOK 需要你自己有模型供应商的 Key；本项目不内置模型。

官网：[https://fnhiq23.github.io/agi-engine-v3/?src=hn&ref=HN-POST-01]
源码：[仓库地址]

欢迎从实现角度挑刺：威胁模型、密钥处理、导入导出边界，我都会逐条技术性回复。
```

### 2.2 Reddit — r/privacy（主帖）

**【发布主体：创始人本人已养号的 Reddit 账号 · AI 不代发】**

**标题**：`I built a browser-local encrypted AI memory PWA – no upload, you bring your own API key. Looking for criticism.`

**正文**
```
Full disclosure: I'm the author of this project. I'm a solo dev, no budget, zero revenue so far, no tokens/crypto, no team.

The idea: I didn't want my private notes to live on someone else's cloud AI. So this is a single-file PWA that runs in your browser. Memories stay in your own localStorage and are encrypted with AES-256-GCM via Web Crypto. The passphrase never leaves your device.

On the model side it's BYOK: you paste your own API key, and your browser talks to your provider directly. I don't hold your key, and there is no server of mine that can read your memories.

What I'd like you to poke holes in:
- Is "encrypted at rest in browser localStorage" a meaningful guarantee for your threat model, or am I overselling it?
- What's the right way to handle a lost passphrase? Right now data is unrecoverable by design.
- Any leak paths I've missed (extensions, page scripts, backups, exports)?

Free tier exists. Pro is $100/year or $15/month via PayPal (no revenue yet). Link: [https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-PRIV-01]

Not asking for upvotes — genuinely looking for a security review. I'll reply to every technical comment as the author.
```

### 2.3 Reddit — r/LocalLLaMA / r/selfhosted（变体）

**【发布主体：创始人本人 Reddit 账号 · AI 不代发】**

**标题**：`Local-first AI memory layer that needs no backend to self-host (single HTML file, BYOK, AES-256-GCM)`

**正文**
```
I'm the author — disclosing that up front. Solo, no budget, zero revenue, no crypto angle.

Sharing an approach rather than a product pitch: the whole thing is one HTML file PWA. There's no backend to self-host because there is no backend at all — memory lives in browser localStorage, encrypted locally with AES-256-GCM (Web Crypto). You supply your own model API key (BYOK), so there's no proxy or key custodian in the middle.

Honest trade-offs I'd like to discuss with this crowd:
- localStorage quota is the ceiling; imports/exports are the only portability story.
- No cloud sync by design — encrypted backup export/import instead.
- "Local-first" here means browser-local, not a self-hosted server. If you expected a Docker container, this isn't it.

Link: [https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-LOCAL-01]

I'll answer implementation questions as the author. No upvote requests.
```

### 2.4 Reddit — r/SideProject（变体）

**【发布主体：创始人本人 Reddit 账号 · AI 不代发】**

**标题**：`[Side Project] I built a single-file encrypted AI memory PWA with 14 languages. Here's what I got wrong.`

**正文**
```
I made this — author here, and I'll be explicit about that. One person, zero budget, $0 revenue so far.

What it is: a browser-only PWA. Your AI memories are stored locally and encrypted with AES-256-GCM; you bring your own API key (BYOK), so I never touch your key or your data. 14 languages, installable, free tier. Pro is $100/year or $15/month via PayPal.

What I got wrong along the way:
- I originally had fake "encrypted" labels on plaintext data. I removed them and implemented real Web Crypto encryption instead.
- I used to describe it with blockchain-ish wording. That was wrong for a local-first product; it's gone now.
- I assumed people wanted more features; most actually cared about whether the data leaves the device.

Link: [https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-SIDE-01]

Happy to answer build questions. Not asking for votes.
```

### 2.5 Product Hunt

**【发布主体：创始人本人 PH Maker 账号 · AI 不代发】**

**标题 / Tagline**：`AGI Engine — a local, encrypted AI memory PWA. You bring the key; we never see it.`

**正文（Short description）**
```
A single-file PWA that keeps your AI memories on your own device, encrypted with AES-256-GCM. BYOK: your model API key stays with you, and there's no server of ours that can read your notes. 14 languages, installable, free tier available.
```

**Maker 首评（发布后立即置顶）**
```
Hi Product Hunt — I'm the maker and sole developer of AGI Engine. Disclosing that clearly: this is my own project, solo-built, zero budget, and currently $0 revenue.

One design decision I'd defend: we don't store your model API key, and we don't have a backend that ingests your memories. The encryption uses Web Crypto AES-256-GCM in your browser; the passphrase is local. The trade-off is real — lose the passphrase and the data is gone, and there's no cloud sync.

We're not here to "win a day". What I'd value most: try the free tier, tell me where the privacy story stops being true, and leave a real question. I'll be in the comments all day answering as the author.
```

**长描述（目录/Launch 页复用，统一英文摘要）**
```
AGI Engine is a local-first AI memory assistant that runs entirely in your browser as a single-file PWA. Memories are stored in your device's localStorage and encrypted with AES-256-GCM using the browser's Web Crypto API. It uses BYOK (bring your own key): your model provider API key stays on your device and your browser connects directly to the provider — there is no server that holds your key or reads your memories. 14 languages, installable PWA, free tier. Pro is $100/year or $15/month via PayPal.
```

### 2.6 GitHub 仓库 README 首屏 + Release Notes（Trending 载体）

**【发布主体：创始人本人 GitHub 账号 · AI 不代发；不刷星、不诱导 star】**

**标题**：`AGI Engine — local-first, AES-256-GCM encrypted AI memory PWA (BYOK)`

**正文（README 首屏）**
```
> Author's note: this is a solo, zero-budget project maintained by me. No tokens, no chain, no funding claims.

AGI Engine keeps your AI memories on YOUR device.

- **Local by default.** Single-file PWA; memories live in browser localStorage. No memory-upload endpoint exists.
- **Real encryption.** AES-256-GCM via Web Crypto. Your passphrase never leaves the browser. Lost passphrase = unrecoverable data (by design).
- **BYOK.** You supply your own model API key; your browser connects to your provider directly. No key custody on our side.
- **Portable.** Encrypted backup export/import; 14 languages; installable.
- **Honest limits.** Browser storage quota; no cloud sync; encryption protects data at rest, not an already-unlocked page.

Pricing: free tier; Pro $100/year or $15/month via PayPal. No revenue claims.

Website: https://fnhiq23.github.io/agi-engine-v3/?src=github&ref=GH-README
```

**Release Notes 模板**
```
## [vX.Y] — <date>
Author: <founder>, solo maintainer. This release is by me, disclosed openly.

- Changed: <具体改动>
- Privacy note: <本次是否影响本地加密/BYOK/零上传；没有就写 "no change">
- Known limitation: <仍然存在的边界>
- Verification: <本地跑过的测试，不写没跑过的>
```

### 2.7 垂直目录条目（AlternativeTo / Slant / SaaSHub / TAAFT）

**【发布主体：创始人本人账号提交 · AI 不代发】**

**标题**：`AGI Engine — Private, locally encrypted AI memory (BYOK)`

**Short description（≤ 约 120 字符，所有目录统一）**
```
Local-first PWA that encrypts your AI memories on-device (AES-256-GCM) with bring-your-own-API-key. No upload, 14 languages, free tier.
```

**Long description**
```
AGI Engine is a privacy-first AI memory assistant that runs entirely in your browser as a single-file PWA. Your memories stay in your device's localStorage, encrypted with AES-256-GCM via Web Crypto. With BYOK (bring your own key), your model API key stays on your device and your browser connects directly to your provider — there is no server that holds the key or reads the notes. 14 languages, installable, free tier available. Pro: $100/year or $15/month via PayPal. Solo-built, zero budget, no token or blockchain component.

Maker / Developer: <founder name> (author, disclosed).
Categories: AI Assistant · Privacy · Note-taking · Self-hosted-style local tools
Website: https://fnhiq23.github.io/agi-engine-v3/?src=directory&ref=DIR-ALT
```

### 2.8 链接模板汇总（与 UTM_TRACKING.md 一致）

| 渠道 | 可粘贴链接 | `site.byChannel` 键 | `data.refCode` |
|---|---|---|---|
| Show HN | `https://fnhiq23.github.io/agi-engine-v3/?src=hn&ref=HN-POST-01` | `hn` | `HN-POST-01` |
| Reddit r/privacy | `https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-PRIV-01` | `reddit` | `RD-PRIV-01` |
| Reddit r/LocalLLaMA | `https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-LOCAL-01` | `reddit` | `RD-LOCAL-01` |
| Reddit r/SideProject | `https://fnhiq23.github.io/agi-engine-v3/?src=reddit&ref=RD-SIDE-01` | `reddit` | `RD-SIDE-01` |
| Product Hunt | `https://fnhiq23.github.io/agi-engine-v3/?src=producthunt&ref=PH-LAUNCH` | `producthunt` | `PH-LAUNCH` |
| GitHub README | `https://fnhiq23.github.io/agi-engine-v3/?src=github&ref=GH-README` | `github` | `GH-README` |
| 垂直目录 | `https://fnhiq23.github.io/agi-engine-v3/?src=directory&ref=DIR-ALT` | `directory` | `DIR-ALT` |

---

## 3. 发布主体归属（强制）

| 渠道 | 谁发布 | AI 的角色 | 为什么不能代发 |
|---|---|---|---|
| Show HN | 创始人本人 HN 账号 | 起草草稿、模拟技术追问 | HN 要求披露作者身份；代发等于冒充 |
| Reddit（所有 sub） | 创始人本人已养号账号 | 起草、按 sub 改写 | 必须披露"我做的这个"；代发会失去身份真实性 |
| Product Hunt | 创始人本人 Maker 账号 | 备素材、写首评草稿 | Maker 身份和评论是信任来源 |
| GitHub | 创始人本人仓库与账号 | 写 README/Release 草稿 | 代码作者身份不可伪造 |
| 垂直目录 | 创始人本人提交账号 | 整理摘要 | Developer/Maker 字段须为真人 |

**执行纪律**：`AI 只产出草稿、台账与判据；任何对外发布、投票、评论回复，均由创始人本人完成。`

---

## 4. 不要做清单（红线）

| # | 禁止行为 | 后果 / 依据 |
|---|---|---|
| 1 | 刷票、买赞、互投群、多账号自推 | HN / PH / Reddit 都会删帖封号；Reddit 诱导投票可致**域名全站封禁** |
| 2 | 在正文或评论里写 "upvote / vote for us / 帮忙点个赞" | 同上，属于诱导投票 |
| 3 | 冒充普通用户、马甲顶帖、让 AI 冒充你发评论 | 违反身份披露规则；一旦被识破，信任资产清零 |
| 4 | 群发私信、批量外链、垃圾评论 | Reddit 64 个 sub 中 34% 明禁自推广、23% 限 9:1；易被全站封 |
| 5 | 同一天在多个 sub 刷同一篇稿 | r/Entrepreneur 禁自推广；r/webdev、r/programming 重罚；跨版刷稿是典型封号模式 |
| 6 | 买 Product Hunt 评价、找人刷好评 | 违反平台规则；情报显示 PH 的价值在反链/信任徽章/邮件，不在票数 |
| 7 | 编造用户数、收入、媒体报道、"已服务 X 万人" | 与项目"去掉虚假宣传"的定位直接冲突 |
| 8 | 蹭区块链 / 链上存储 / 代币概念；标题写 "AI wrapper" | 产品不是链上产品；HN 情报明确这类标题已失效 |
| 9 | 用 AI 或外包账号代替你发布 | 身份披露失效；本文件所有模板的披露句都要求本人发出 |
| 10 | 48 小时后继续追帖、反复顶 | HN 情报显示约 92% 影响在 48h 后结束；继续投入边际收益很低，应转去沉淀资产 |

---

## 5. 渠道 ROI 判定标准（相对判据，不是行业基准）

**观察窗口**（按情报设定）：Show HN 48 小时；Reddit 发布后 48 小时；Product Hunt 发布日 + 次日；目录站 7 天与 30 天各看一次。

**数据源**：`/api/report` 的 `site.byChannel`、`site.views`、`site.heroCtaClicks`、`site.toAppClicks`、`site.uniqueVisitors`、顶层 `channels`；配合 `growth/UTM_TRACKING.md` 的 `refCode` 台账与人工记录的真实评论原话。

> 重要口径：`site.byChannel[渠道]` 统计的是**该渠道归因下的官网事件数**，不是访客数，更不是收入。付款渠道在 webhook 侧通常落到 `direct`，所以**不要用它判断哪个渠道赚钱**（原因见 UTM_TRACKING.md 第 5 节）。

| 渠道 | 主看信号（按优先级） | 明确不看 | 继续 / 降级规则 |
|---|---|---|---|
| Show HN | ① 实质性技术评论条数与原话 ② `site.byChannel.hn` 的 `site_view` 与 `toAppClicks` ③ 是否有人真的去读加密实现 | 点数、排名 | 有 ≥1 条真实技术讨论且 CTA 点击 > 0 → 保留为信任渠道；票数低但评论真 → 仍算合格；连续 2 次诚实发布后事件与 CTA 均为 0 → 降级为"仅维护 README/回复资产" |
| Reddit | ① 真实共鸣评论（"我也有这个问题"）② 无删除/警告 ③ `site.byChannel.reddit` 的 CTA | upvote 数 | 收到社区警告 → 立即停该 sub；互动真但 CTA 为 0 → 改文案的披露与链接位置，不换 sub；无互动 → 换 sub 角度，不换产品叙事 |
| Product Hunt | ① 邮件收集数 ② 反链/信任徽章 ③ `site.byChannel.producthunt` 的 `site_view` 与 `toAppClicks` | 当日排名、票数 | 注册 50–800 只是情报中的定性区间，不当 KPI；有邮箱与外链即算达标；无 → 保留条目资产，不再投入整天互动 |
| GitHub Trending | ① 非诱导的 star/fork、issue 质量 ② `src=github` 带来的事件 ③ README 被引用 | 是否真的上了 Trending | Trending 不可控；只要仓库成为"外部落地后被读到的信任页"，就算完成使命 |
| 垂直目录 | ① 收录是否存活 ② 7/30 天持续命中 `src=directory` 事件 ③ 长尾查询是否出现品牌词 | 提交当天的点击 | 目录是复利资产：收录存活 + 长尾事件持续增长即合格；30 天仍无收录 → 只补摘要，不重复提交刷屏 |

**统一决策规则**
1. 先按 observing window 记录台账，不凭印象判断。
2. 有真实互动但无 CTA → 优化文案和链接，**不换渠道**（问题在落地页/话术，不在渠道）。
3. 有 CTA 但无付款 → 属早期正常现象；按 DEL-015 的口径，当前不能把付款可靠归因到渠道，**不要据此判死刑**。
4. 连续 2 次诚实执行后 `site_view` 与 CTA 均为 0 → 降级为"只维护资产"，停止重复发布。
5. 任何渠道只要触发第 4 节红线，立即停止，不看 ROI。

**诚实声明**：本文件不承诺流量、注册或收入数字。所有判据是创始人用来做"下周主攻哪个渠道"的相对标尺，且依赖真实上报数据；在数据为 0 时，正确结论是"尚未观测到"，不是"渠道失败"或"渠道成功"。

---

## 6. 与归因体系的衔接

1. 发布前：按第 2.8 节生成带 `src`/`ref` 的链接，记入台账（渠道、sub、链接、refCode、发布时间）。
2. 发布后：用无痕窗口打开一次链接，确认 `/api/event?sharecode=...` 正常上报（操作 SOP 见 `growth/UTM_TRACKING.md` 第 6 节）。
3. 观察窗结束：从 `/api/report` 抄 `site.byChannel`、`site.heroCtaClicks`、`site.toAppClicks`，与 `refCode` 台账对齐，套用第 5 节判据。
4. 沉淀：把真实评论原话、技术质疑、目录回执存为资产（README 更新 / FAQ 增补 / 目录摘要修订），对应 DEL-014 的"复利"思路。
