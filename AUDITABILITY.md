DEL-025 · 专员F·可审计性工程师

# 可审计性清单（AUDITABILITY）

> 本文件把「打开一个文件把代码读完」的静态声明，变成「任何人随时可重复执行」的构建产物校验。
> 配套的零依赖校验脚本是 `tools/verify_build.py`，只使用 Python 标准库，离线运行，不联网、不上传。

## 一、本清单的目的

官网 `index.html` 对外声明：开源可审计、零上传、使用标准算法（AES-256-GCM + PBKDF2）。
但一句声明本身无法自证——审计者真正要确认的是：

> **官网声称的加密实现，就是我手上正在运行的这个版本。**

本清单用 SHA-256 把「被审计的核心文件」在某一时刻的字节内容固定下来。任何人下载仓库后，
运行一条命令即可确认自己拿到的文件与清单记录是否逐字节一致，从而排除「拿错版本」或「被中间人改动」。

这不是信任某个平台，而是信任可复现的计算过程：哈希计算完全在本地完成，结果可人工核对。

## 二、核心文件哈希清单

下表由 `python3 tools/verify_build.py --update` 根据实际文件计算生成，请勿手工编造哈希。
「文件」列是相对仓库根目录的路径；`server.js` 在本仓库中的实际路径为 `server/server.js`。

<!-- HASH_TABLE_BEGIN -->
| 文件 | 用途 | SHA-256 | 开源状态 |
| --- | --- | --- | --- |
| `app.html` | 单文件 PWA 主体，内含 SecureVault 加密内核 | `ab6af3295a4932adc5c9a4e08eb8230725a8c0800b8597b6158855dab480ae09` | 开源（MIT） |
| `index.html` | 官网首页，对外声明零上传与开源可审计 | `53e3ace0edf07ee39946b42f98dd50cf51f514f6e4853d7541891a5a3614d23c` | 开源（MIT） |
| `server/server.js` | 本地服务端程序（即 server.js） | `f6fcb090b1c70402cbc7c1d99efd67349104ce8604e51888612c7b89228516bd` | 开源（MIT） |
| `LICENSE` | MIT 许可证全文 | `16dee154072a71de5bb9c4c3e0c9478bf6ab36c467f4851f1ed79f92bd8bcd9b` | 开源（MIT） |
| `NOTICE` | 版权与第三方归属声明 | `b80e94589dfc48c4938f828bde6950093edbef89a0da45eae4a9b372a4e05d2d` | 开源（MIT） |
| `SECURITY.md` | 安全策略与漏洞披露流程 | `359128e57c4cfbcd44cba49f6e2fc1588bb679287b87723b2f342217f1744c91` | 开源（MIT） |
| `IP_BOUNDARY.md` | 知识产权与品牌边界声明 | `8968f1a88eb5f985a72cd7c1dc1b06450a2f252d6988c396700f9b3f31738663` | 开源（MIT） |
<!-- HASH_TABLE_END -->

表中「开源状态」均为开源（MIT），对应公开仓库 `Fnhiq23/agi-engine-v3` 的 MIT LICENSE 与 NOTICE。

## 三、加密内核的可审计锚点

审计者不需要在 156KB 的单文件里盲找，按下列位置直接查看 `app.html`（行号随版本可能浮动，
请以函数名与代码字符串为准；哈希锁定的正是这些具体内容）：

| 锚点 | 位置 | 应当看到的内容 |
| --- | --- | --- |
| 加密内核入口注释 | `app.html:1236` 起 | `SECURE VAULT — real AES-256-GCM + PBKDF2 encryption` |
| `SecureVault` 对象定义 | `app.html:1240` | 所有加密逻辑集中于此，无框架、无外部依赖 |
| 迭代次数 | `app.html:1243` | `iterations: 210000` |
| 口令导入（不可提取） | `app.html:1246` | `importKey(..., 'PBKDF2', false, ['deriveKey'])`，第四参数 `false` 表示原始密钥材料不可被导出 |
| 密钥派生 | `app.html:1249`–`1255` | PBKDF2，摘要 `SHA-256`，迭代取自 `this.iterations`；派生出 `AES-GCM` `length: 256` 的密钥，且该密钥同样不可提取 |
| 加密 | `app.html:1265`–`1273` | 16 字节随机 salt、12 字节随机 IV，调用 `crypto.subtle.encrypt({ name: 'AES-GCM', iv }, ...)`；输出结构 `{ v: 1, alg: 'AES-256-GCM', iter, salt, iv, data }` |
| 解密 | `app.html:1276`–`1286` | 从载荷读取 salt / iv / iter，调用 `crypto.subtle.decrypt`，迭代数允许来自载荷以兼容历史数据 |
| 口令校验器 | `app.html:1289`–`1298` | 用密钥加密固定字符串 `AGI-VAULT-VERIFY`，只保存密文，不明文保存口令 |
| 与记忆存储接线 | `app.html:2048` 起 | `PRIVACY VAULT UI` 把 `SecureVault` 接到真实记忆读写路径 |

关键判断点：整个内核只调用浏览器原生 `crypto.subtle`，没有自研密码算法、没有随机数替代实现、
没有把口令或明文发送到任何网络地址。审计时应重点确认这一点，以及是否存在额外的网络请求代码。

## 四、如何验证（三步）

**第 1 步：获取源码。** 克隆公开仓库并进入目录，同时记录当前提交号：

```bash
git clone https://github.com/Fnhiq23/agi-engine-v3.git
cd agi-engine-v3
git rev-parse HEAD
```

（也可以下载对应版本的源码包，但务必确认它与上表中的文件来自同一版本。）

**第 2 步：运行校验脚本。** 需要 Python 3，无需安装任何第三方依赖：

```bash
python3 tools/verify_build.py
```

**第 3 步：看结果。** 脚本逐项打印 `MATCH` / `MISMATCH` / `MISSING` 并给出汇总：

- 全部 `MATCH`：你手上的文件与清单记录逐字节一致；
- 出现 `MISMATCH` 或 `MISSING`：版本不一致或文件有改动。先确认该改动是否有意发布；
  若确属正常发布，经人工审阅后运行 `python3 tools/verify_build.py --update` 更新清单，并提交新的 git commit。

## 五、诚实边界声明

**哈希能证明什么：** 你当前持有的文件，与清单生成时的文件字节完全一致。它能发现文件被改动、
版本拿错、发布包被替换等情况。`--update` 只改表格、不改正文，且必须显式执行，因此正常校验不会悄悄改写证据。

**哈希不能证明什么：** 它不能证明代码没有后门、没有逻辑漏洞、没有恶意行为。哈希相同只能说明
「字节一样」，如果原始代码本身就有问题，哈希照样会 `MATCH`。清单由维护者生成，其信任链最终仍依赖
维护者本人与 git 历史，**清单不是自证的**。所以：审计者仍然需要自己读代码，尤其是第三节列出的加密内核
以及任何涉及网络请求、存储导出的路径。本工具降低的是「验证版本一致性」的成本，不替代代码审计。

**为什么不用 IPFS / 链上锚定：** 本项目明确声明不含区块链、代币与智能合约。引入链上锚定或 IPFS
既与品牌声明冲突，又会带来外部依赖与额外的信任面，违背「零上传、离线可用」的设计目标。因此采用
**git commit + 文件哈希**的轻方案：零依赖、可离线运行、无任何数据上传，任何人用一条命令即可复核。

**更新流程约定：** 文件发生有意变更 → 人工审阅变更内容 → 运行 `--update` 重算哈希 →
提交 git commit → 在发布说明中写明该 commit，使「清单版本」与「代码版本」始终可对应。
