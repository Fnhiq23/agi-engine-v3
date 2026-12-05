# DEL-033 · 多端适配 P0 修复与 PWA 补全

> 编码：DEL-033 ｜ 签发：创始人（亲自主刀）｜ 日期：2026-11-29 ｜ 状态：已签发·代码落地
> 作战任务：根据专员I 的 DEL-030 审计，修复三个 P0（官网移动导航消失 / iOS 输入框缩放 / PWA 名不副实），兑现"本地优先、可安装"的核心承诺。

---

## 0. 为什么这三个 P0 必须修

专员I 的审计把"适配性各端"从口号变成了可验证的事实。三个 P0 的共同点是：**它们都直接推翻我们对外承诺的东西**——

- 官网承诺"30 秒体验"，手机访客却连导航都没有 → 承诺打折。
- 应用承诺 BYOK 配置简单，iPhone 用户输入框一聚焦就放大 → 配置流程卡死。
- 应用自称"可安装 PWA / 本地优先"，却没有 manifest 也没有 Service Worker → Android 装不了、断网打不开 → **核心承诺失真**。

第一性原理：一个自称本地优先的产品，断网打不开，是比"功能少"严重得多的问题——它动摇的是整个品牌的根基。

---

## 1. 已落地修复

### P0-1 · 官网移动端导航消失 → 已修
- `index.html:79`（`@media max-width:760px`）：由 `.nav-links{display:none}` 改为横向滚动方案——`display:flex; order:3; width:100%; overflow-x:auto; white-space:nowrap`，并让 nav.wrap 换行。
- **效果**：手机访客可直接横向滑动访问 5 个导航锚点（如何工作/功能/定价/FAQ/开发者），不必一路下滚。选横向滚动而非汉堡菜单，是因为改动最小、零 JS、不会引入新的可访问性问题。

### P0-2 · iOS 输入框 14px 自动缩放 → 已修
- `app.html`：新增全局规则 `input, textarea, select { font-size:16px !important; }`。
- **效果**：iOS Safari 聚焦输入框时不再强制放大页面，BYOK 配置流程不卡死。用 16px 而非 `maximum-scale=1`（那是 DEL-032 刚移除的无障碍反模式）。

### P0-3 · PWA 名不副实 → 已补全三件套
- **新建 `manifest.webmanifest`**：standalone 显示、theme/background color、SVG data-URI 图标（无需二进制文件）、start_url 指向 app.html。
- **新建 `sw.js`**：Service Worker，核心页面 cache-first；明确不缓存 `/api/*`（埋点/支付必须实时），不缓存跨域请求（用户 BYOK 模型调用），断网 fallback 到已缓存的 app.html。
- **`app.html` 注册**：head 加 manifest link + favicon；body 末尾加注册逻辑（仅 https 环境，失败静默降级）。
- **效果**：Android 可安装、断网后可打开已访问页面——"本地优先 / 可安装"从宣称变为事实。

### 顺带的诚实改进（DEL-032）
- 移除 viewport 的 `user-scalable=no`（WCAG 无障碍）。
- 主对话与登录页的模拟回复改为诚实标注"演示模式，不是真实 AI"。

---

## 2. 验收标准

- [x] `node --check sw.js` 通过
- [x] app.html 花括号 638/638 平衡
- [x] app.html 6 个 JS 脚本全部语法通过
- [x] index.html 花括号 188/188 平衡
- [x] manifest.webmanifest JSON 合法
- [x] 7 项可审计哈希在同步后重新固化，全部 MATCH
- [ ] 真机验证：Android 安装 PWA + 断网打开（需真机，AI 无法代测）
- [ ] 真机验证：iPhone 输入框聚焦不缩放（需真机）

---

## 3. 诚实边界

- Service Worker 缓存的是**公开静态页面**，不缓存任何记忆内容或 API 数据——记忆仍在用户本地 localStorage，不进 SW cache。
- PWA 可安装性依赖 HTTPS（GitHub Pages 满足）；本地 http 调试时注册会静默跳过，属预期行为。
- 深浅色主题、ARIA 焦点管理、对比度属于 DEL-030 的 P1，本轮未做（避免在 G0 阶段堆改动），列为下一轮。
