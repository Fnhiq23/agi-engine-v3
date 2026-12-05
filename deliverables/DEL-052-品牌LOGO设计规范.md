# DEL-052 | 品牌LOGO设计规范 | 专员S·视觉品牌官 | 任务：设计一眼可记的原创LOGO与多尺寸应用

> 文档性质：品牌视觉规范（可执行的 SVG 源码 + 使用边界）
> 适用对象：AGI Engine（本地优先个人 AI 记忆助手 PWA）
> 关联交付：DEL-019 知识产权防线 / NOTICE 商标声明
> 状态：原创设计稿，供项目主刀落地；不代表已注册商标

---

## 1. 目标与范围

本规范解决一个具体问题：`index.html` 与 `app.html` 目前使用 emoji（🔐）data-URI 作为 favicon，缺少正式品牌标识。emoji 依赖系统字体渲染，跨平台外观不一致，也无法承载品牌语义。

本交付提供一套**纯几何、零外部依赖**的原创 LOGO：一个可记忆的核心图形，三种即用 SVG（favicon / 横版 / 分享徽标），以及从 16px 到 1080px 的应用规则。

一句话目标：让用户在 1 秒内看懂「这是一个把记忆锁在自己设备里的 AI」，并在下一次看到时能认出来。

---

## 2. 设计理念

### 2.1 核心概念：记忆保险库（Memory Vault）

LOGO 由三层语义叠加，全部用几何表达：

1. **外框 = 本地保险库**：圆角方形轮廓，暗示设备边界与受保护的容器；圆角而非尖角，表达「个人、亲和、非企业级冷硬」。
2. **中心绿点 = 记忆核心**：一个实心绿色圆点是唯一视觉焦点，代表用户自己的记忆库，也是唯一「点亮」的位置。
3. **三个蓝点 + 连线 = 神经连接**：三条细线从核心延伸到三个蓝色节点，构成「大脑连接 / 记忆节点」的抽象形态；蓝色代表 AI 与智能流动。

整体读作：**「被本地容器保护的、彼此连接的记忆节点」**。它同时是保险库、是大脑突触、也是星座——三种解读都指向同一个词：记忆。

### 2.2 为什么一眼可记

- **简单几何**：只有圆角方框、圆点、直线三种元素，没有渐变噪点、没有复杂轮廓，缩到 16px 仍可辨认。
- **单一焦点**：绿色实心圆点是画面唯一高亮，视线落点唯一；其余元素都是卫星与框架。
- **主色强对比**：#00e5a0 与 #38bdf8 在 #071816 深底上分别达到 11.04:1 与 8.51:1 对比度，远超 WCAG AA；「绿核 + 蓝节点 + 深底」的组合形成稳定色彩记忆锚点。
- **可复述**：用户可以用一句话描述它——「绿色核心连着三个蓝点的保险库」，便于口头传播。

### 2.3 三条设计原则

| 编号 | 原则 | 含义 | 检验方法 |
| --- | --- | --- | --- |
| P1 | 单一焦点 | 任意尺寸下只允许一个视觉中心（绿核） | 灰阶化后仍能第一眼看到中心圆点 |
| P2 | 几何自足 | 不依赖 emoji、位图、外部字体或渐变才能成立 | 删除颜色后图形仍可读 |
| P3 | 尺度一致 | 16px 与 1080px 使用同一套几何比例，不另行重绘 | 叠对两个尺寸的外框与圆点位置，比例一致 |

---

## 3. 构成与几何规范

- **基准网格**：64 × 64 单位，所有版本由此缩放。
- **安全边距**：图形外框距画布边缘 7 单位（约 11%），任何场景不得侵蚀。
- **外框**：`x=7 y=7 w=50 h=50 rx=12`，描边 `#00e5a0`，`stroke-width=3`。
- **连接线**：从中心 (32,32) 到 (32,16) / (19,43) / (45,43)，`#38bdf8`，`stroke-width=2.5`，圆头。
- **节点**：核心 `r=8` 绿 + `r=3` 深色内芯；卫星 `r=3.5` 蓝，共三点。
- **字形**：文字使用 system font fallback 栈，不加载 Web Font；`AGI` 白色，`Engine` 绿色，强调品牌后半段的「引擎」。
- **禁用**：立体投影、外发光（分享徽标中的同心圆是背景装饰，不是 LOGO 本体）、斜面、描边字、字距夸张变形。

---

## 4. 完整 SVG 源码（可直接复制）

三个 SVG 均为独立可渲染文件：根元素带 `xmlns` 与正确 `viewBox`，无外部资源引用。

### 4.1 ① favicon 64×64（图标版，data-URI 友好）

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="AGI Engine">
  <rect width="64" height="64" rx="14" fill="#071816"/>
  <rect x="7" y="7" width="50" height="50" rx="12" fill="none" stroke="#00e5a0" stroke-width="3"/>
  <path d="M32 32L32 17M32 32L19 42M32 32L45 42" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>
  <circle cx="32" cy="32" r="8" fill="#00e5a0"/>
  <circle cx="32" cy="32" r="3" fill="#071816"/>
  <circle cx="32" cy="16" r="3.5" fill="#38bdf8"/>
  <circle cx="19" cy="43" r="3.5" fill="#38bdf8"/>
  <circle cx="45" cy="43" r="3.5" fill="#38bdf8"/>
</svg>
```

替换为 data-URI 时，`#` 必须编码为 `%23`、`<`/`>` 编码为 `%3C`/`%3E`。已编码的即用字符串（可直接替换 `index.html` / `app.html` 的 emoji 行）：

```text
data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2064%2064'%3E%3Crect%20width='64'%20height='64'%20rx='14'%20fill='%23071816'/%3E%3Crect%20x='7'%20y='7'%20width='50'%20height='50'%20rx='12'%20fill='none'%20stroke='%2300e5a0'%20stroke-width='3'/%3E%3Cpath%20d='M32%2032L32%2017M32%2032L19%2042M32%2032L45%2042'%20stroke='%2338bdf8'%20stroke-width='2.5'%20stroke-linecap='round'%20opacity='.85'/%3E%3Ccircle%20cx='32'%20cy='32'%20r='8'%20fill='%2300e5a0'/%3E%3Ccircle%20cx='32'%20cy='32'%20r='3'%20fill='%23071816'/%3E%3Ccircle%20cx='32'%20cy='16'%20r='3.5'%20fill='%2338bdf8'/%3E%3Ccircle%20cx='19'%20cy='43'%20r='3.5'%20fill='%2338bdf8'/%3E%3Ccircle%20cx='45'%20cy='43'%20r='3.5'%20fill='%2338bdf8'/%3E%3C/svg%3E
```

### 4.2 ② 横版 logo（图标 + AGI Engine，深色底）

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 120" width="560" height="120" role="img" aria-label="AGI Engine 记忆只留在你的设备">
  <rect width="560" height="120" rx="18" fill="#071816"/>
  <g transform="translate(16 20) scale(1.25)">
    <rect width="64" height="64" rx="14" fill="#071816"/>
    <rect x="7" y="7" width="50" height="50" rx="12" fill="none" stroke="#00e5a0" stroke-width="3"/>
    <path d="M32 32L32 17M32 32L19 42M32 32L45 42" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>
    <circle cx="32" cy="32" r="8" fill="#00e5a0"/>
    <circle cx="32" cy="32" r="3" fill="#071816"/>
    <circle cx="32" cy="16" r="3.5" fill="#38bdf8"/>
    <circle cx="19" cy="43" r="3.5" fill="#38bdf8"/>
    <circle cx="45" cy="43" r="3.5" fill="#38bdf8"/>
  </g>
  <text x="120" y="58" fill="#ffffff" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif" font-size="40" font-weight="700" letter-spacing="1">AGI <tspan fill="#00e5a0">Engine</tspan></text>
  <text x="121" y="86" fill="#9fbdb6" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif" font-size="15" letter-spacing="2">记忆只留在你的设备</text>
</svg>
```

用途：官网 header、README 顶部、文档封面。深色底已内嵌，浅色页面无需反色处理。

### 4.3 ③ 分享图徽标（1080×1080）

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080" role="img" aria-label="AGI Engine 分享图徽标">
  <defs>
    <radialGradient id="agiBg" cx="50%" cy="42%" r="65%">
      <stop offset="0" stop-color="#0d2b26"/>
      <stop offset="1" stop-color="#071816"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#agiBg)"/>
  <circle cx="540" cy="470" r="300" fill="none" stroke="#00e5a0" stroke-opacity=".14" stroke-width="2"/>
  <circle cx="540" cy="470" r="240" fill="none" stroke="#38bdf8" stroke-opacity=".12" stroke-width="2"/>
  <g transform="translate(380 310) scale(5)">
    <rect width="64" height="64" rx="14" fill="#0d2b26"/>
    <rect x="7" y="7" width="50" height="50" rx="12" fill="none" stroke="#00e5a0" stroke-width="3"/>
    <path d="M32 32L32 17M32 32L19 42M32 32L45 42" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>
    <circle cx="32" cy="32" r="8" fill="#00e5a0"/>
    <circle cx="32" cy="32" r="3" fill="#0d2b26"/>
    <circle cx="32" cy="16" r="3.5" fill="#38bdf8"/>
    <circle cx="19" cy="43" r="3.5" fill="#38bdf8"/>
    <circle cx="45" cy="43" r="3.5" fill="#38bdf8"/>
  </g>
  <text x="540" y="720" text-anchor="middle" fill="#ffffff" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif" font-size="76" font-weight="700">AGI <tspan fill="#00e5a0">Engine</tspan></text>
  <text x="540" y="790" text-anchor="middle" fill="#9fbdb6" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif" font-size="30" letter-spacing="4">记忆只留在你的设备</text>
  <text x="540" y="850" text-anchor="middle" fill="#38bdf8" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif" font-size="20" letter-spacing="3">LOCAL-FIRST MEMORY</text>
</svg>
```

注：`radialGradient` 与同心圆只存在于分享图背景，不属于 LOGO 本体；LOGO 本体始终保持纯几何。

---

## 5. 多尺寸应用表

| 场景 | 尺寸 | 使用版本 | 简化程度与要点 |
| --- | --- | --- | --- |
| 浏览器 favicon | 16×16 | ① 图标版 | 最小可用尺寸；保留外框、绿核、三点；`stroke-width` 视觉上会变细，可接受 |
| 书签 / 标签页高亮 | 32×32 | ① 图标版 | 完整图形；卫星圆点清晰可数 |
| 高 DPI favicon / 社交头像 | 64×64 | ① 图标版 | 完整图形；data-URI 或独立 `logo-64.svg` |
| PWA icon | 192×192 | ① 图标版（放大） | 矢量等比放大；背景圆角随平台遮罩由系统处理，勿自行加第二层圆角 |
| PWA icon | 512×512 | ① 图标版（放大） | 同上；PWA maskable 版本需把核心图形收进安全区（中心 80% 内） |
| 官网 header | 高度 40–56px | ② 横版 | 保留图标 + 文字；小于 40px 高时隐藏 Slogan，仅留图标 + 字标 |
| README / 文档封面 | 宽度 ≤ 560px | ② 横版 | 等比缩放；深色底填满容器，不加白边 |
| 分享图 | 1080×1080 | ③ 分享徽标 | 完整版 + 背景装饰；导出时栅格化为 PNG，勿二次压缩至有损模糊 |

通用规则：任何尺寸都**不重绘**、只等比缩放。低于 16px 的显示场景不使用本 LOGO，改用纯文字 `AGI`。

---

## 6. 颜色规范与可访问性

| 角色 | HEX | 使用场景 | 对比度（对 #071816） |
| --- | --- | --- | --- |
| 主色 · 记忆绿 | `#00e5a0` | 核心圆点、外框、字标高亮、关键 CTA | 11.04:1 ✅ AAA |
| 辅色 · 连接蓝 | `#38bdf8` | 连接线、卫星节点、分享图副标 | 8.51:1 ✅ AAA |
| 深色底 · 保险库黑 | `#071816` | LOGO 背景、favicon 底、网站主背景 | 基准底色 |
| 文字主色 | `#ffffff` | 字标 `AGI`、正文标题 | 18.24:1 ✅ AAA |
| 文字次色 | `#9fbdb6` | Slogan、辅助说明 | 9.06:1 ✅ AAA |
| 背景装饰 | `#0d2b26` | 仅分享图径向渐变起点 | 装饰用途，不承载信息 |

- 上述文字与图形组合均满足 **WCAG 2.1 AA**（4.5:1 文本 / 3:1 图形），实际达到 AAA。
- 灰阶测试：移除颜色后，绿核仍是最亮点，图形语义不丢失。
- 色盲友好：绿/蓝在红绿色盲下仍保持明度差，不以颜色作为唯一信息载体。
- 禁止在 LOGO 上叠加半透明遮罩或降低不透明度（装饰同心圆除外）。

---

## 7. 使用边界

1. **不得扭曲**：严禁非等比缩放、拉伸、斜切、旋转为角度、改变圆角半径。
2. **不得改色**：严禁替换主色/辅色、加彩虹渐变、反色成白底版本；浅色页面请放置深色底容器。
3. **不得重绘**：严禁增删节点、改变连线数量或角度、给 LOGO 加投影/描边/外发光。
4. **最小尺寸**：图标版不得小于 **16×16 px**；横版不得小于 **120×26 px**；低于此限改用文字。
5. **留白区（clear space）**：以核心圆点半径 `r` 为 1 单位，LOGO 四周至少保留 **2r** 空白；横版文字右侧同样保留 2r。
6. **文字完整性**：不得拆分 `AGI Engine`、不得更改字重对比或 Slogan 用词。
7. **背景限制**：仅用于深色背景；若必须出现在照片上，需加深色底板且保证底板不透明。

---

## 8. 商标与合规说明

- 依据 `NOTICE`：**AGI Engine is a trademark of Fnhiq23.**「AGI Engine」名称、Logo 与官方标识的权利归 Fnhiq23 所有。
- 本 LOGO 作为品牌识别的一部分，与名称共同构成官方标识；MIT License 仅授权软件代码，**不授权**名称与 Logo 的使用。
- 任何 fork、修改或衍生版本必须改名并移除本 LOGO 与「AGI Engine」字样，不得暗示官方背书。
- 本文件为原创设计输出，SVG 由纯几何路径构成，不引用第三方素材、不嵌入外部字体，**可商用**；但「可商用」指设计成果本身的使用权，不等于授予商标使用权。
- 不虚构注册状态：截至本文件撰写时，不声明该 LOGO 已注册或已申请注册商标；商标权具有地域性，`NOTICE` 中的声明起警示与证据留存作用。
- 本规范不含区块链、代币或智能合约相关内容。

---

## 9. 落地清单（供主刀执行）

- [ ] 将 `index.html` 第 14 行与 `app.html` 第 8 行的 emoji favicon 替换为 §4.1 的 data-URI。
- [ ] 在 `assets/` 下保存 `logo-64.svg`、`logo-horizontal.svg`、`logo-share-1080.svg` 三个独立文件。
- [ ] 在 `manifest.webmanifest` 中把 192/512 图标指向由 §4.1 导出的 PNG（或保留 SVG 若平台支持）。
- [ ] 官网 header 引入 §4.2 横版；宽度不足 40px 高时隐藏 Slogan。
- [ ] 分享图使用 §4.3 导出 PNG；保留 Slogan 与英文副标。
- [ ] 发布前自检：16px 下绿核可辨、灰阶下焦点唯一、无外部字体请求、无 emoji 残留；三个 SVG 均可独立渲染。
