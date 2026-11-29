#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AGI Engine 可审计性构建校验脚本（零依赖，仅用 Python 标准库）

用途：
  1. 计算仓库中「核心文件」的真实 SHA-256；
  2. 读取 AUDITABILITY.md 中记录的哈希并逐项比对，输出 MATCH / MISMATCH / MISSING；
  3. 支持 --update 模式，用当前文件的真实哈希重写清单中的哈希表格区域；
  4. 进程退出码：全部 MATCH 为 0，否则为 1，便于 CI 或人工快速判断。

设计原则：
  - 不联网、不上传、不引入任何第三方库，符合项目「零上传、开源可审计」的品牌声明；
  - 不使用 IPFS / 链上锚定 / 抗量子等与品牌冲突的机制，仅用「git commit + 文件哈希」轻方案；
  - 清单正文由人维护，脚本只负责表格标记区间内的哈希行，避免覆盖正文说明；
  - 任何文件缺失、读取失败、清单损坏都优雅降级为 MISSING 并给出原因，不抛裸异常。

用法：
  python3 tools/verify_build.py           # 校验模式（默认）
  python3 tools/verify_build.py --update  # 用真实哈希重建清单表格
"""

import argparse  # 标准库：命令行参数解析
import hashlib  # 标准库：SHA-256 计算
import re  # 标准库：从 Markdown 表格中提取哈希
import sys  # 标准库：控制退出码
import unicodedata  # 标准库：计算中文等宽字符的显示宽度，保证表格对齐
from pathlib import Path  # 标准库：跨平台的路径处理


# 脚本位于 <仓库根>/tools/ 下，因此仓库根目录是父目录的父目录。
# 用绝对路径解析，保证从任意工作目录执行都能正确定位文件。
ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "AUDITABILITY.md"

# 哈希表格的起止标记。脚本只改写这两个标记之间的内容，正文永远保留。
BEGIN_MARK = "<!-- HASH_TABLE_BEGIN -->"
END_MARK = "<!-- HASH_TABLE_END -->"

# 合法 SHA-256 十六进制串（64 位）。
HASH_PATTERN = re.compile(r"^[0-9a-fA-F]{64}$")

# 核心文件清单：(相对仓库根的路径, 用途说明, 开源状态)。
# 注意：server.js 在仓库中的实际路径是 server/server.js，这里如实记录。
CORE_FILES = [
    ("app.html", "单文件 PWA 主体，内含 SecureVault 加密内核", "开源（MIT）"),
    ("index.html", "官网首页，对外声明零上传与开源可审计", "开源（MIT）"),
    ("server/server.js", "本地服务端程序（即 server.js）", "开源（MIT）"),
    ("LICENSE", "MIT 许可证全文", "开源（MIT）"),
    ("NOTICE", "版权与第三方归属声明", "开源（MIT）"),
    ("SECURITY.md", "安全策略与漏洞披露流程", "开源（MIT）"),
    ("IP_BOUNDARY.md", "知识产权与品牌边界声明", "开源（MIT）"),
]


def display_width(text):
    """按终端显示宽度计算字符串长度：中日韩全角字符占 2 列，其余占 1 列。"""
    width = 0
    for ch in text:
        # W = Wide（如汉字），F = Fullwidth（如全角标点），均占两列
        width += 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1
    return width


def pad(text, width):
    """按显示宽度右侧补空格，使中文表格也能对齐。"""
    return text + " " * max(0, width - display_width(text))


def short_hash(value):
    """把 64 位哈希截断为前 12 位，便于人眼在同一行内比较。"""
    return value[:12] + "…" if value else "（无）"


def compute_sha256(path):
    """
    分块计算文件的 SHA-256，返回小写十六进制字符串。
    分块读取避免一次性把大文件载入内存；读取失败由调用方捕获 OSError。
    """
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def current_hashes():
    """
    计算全部核心文件的当前哈希。
    返回字典 {相对路径: 哈希或 None}；文件不存在或读取失败时值为 None。
    """
    result = {}
    for rel_path, _, _ in CORE_FILES:
        target = ROOT / rel_path
        if not target.is_file():
            result[rel_path] = None
            continue
        try:
            result[rel_path] = compute_sha256(target)
        except OSError:
            # 权限不足、磁盘错误等：优雅降级，不中断整个校验
            result[rel_path] = None
    return result


def parse_manifest(text):
    """
    从清单正文中解析哈希表格，返回 {相对路径: 记录哈希}。
    只读取两个标记之间的行，且只接受 64 位十六进制值，表头/分隔行会被自动忽略。
    """
    records = {}
    if BEGIN_MARK not in text or END_MARK not in text:
        return records
    block = text.split(BEGIN_MARK, 1)[1].split(END_MARK, 1)[0]
    for line in block.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        columns = [item.strip() for item in line.strip("|").split("|")]
        if len(columns) < 3:
            continue
        name = columns[0].strip("` ").strip()
        value = columns[2].strip("` ").strip()
        if HASH_PATTERN.fullmatch(value):
            records[name] = value.lower()
    return records


def build_table(hashes):
    """根据当前哈希生成 Markdown 表格文本（含表头与分隔行）。"""
    lines = [
        "| 文件 | 用途 | SHA-256 | 开源状态 |",
        "| --- | --- | --- | --- |",
    ]
    for rel_path, purpose, status in CORE_FILES:
        value = hashes.get(rel_path)
        shown = f"`{value}`" if value else "（文件不存在，无法计算）"
        lines.append(f"| `{rel_path}` | {purpose} | {shown} | {status} |")
    return "\n".join(lines)


def replace_table(text, table):
    """
    用新表格替换清单中的标记区间，正文其他部分原样保留。
    若标记缺失则追加到文件末尾；若清单文件不存在则由调用方创建最小模板。
    """
    block = BEGIN_MARK + "\n" + table + "\n" + END_MARK
    if BEGIN_MARK in text and END_MARK in text:
        before, rest = text.split(BEGIN_MARK, 1)
        _, after = rest.split(END_MARK, 1)
        return before + block + after
    # 兜底：标记丢失时追加，不破坏已有正文
    separator = "" if text.endswith("\n") or not text else "\n"
    return text + separator + "\n" + block + "\n"


def do_update():
    """重新计算全部哈希，并写回 AUDITABILITY.md 的哈希表格区域。"""
    hashes = current_hashes()
    table = build_table(hashes)

    if MANIFEST.exists():
        try:
            original = MANIFEST.read_text(encoding="utf-8")
        except OSError as exc:
            print(f"错误：无法读取清单文件 {MANIFEST}：{exc}")
            return 1
        updated = replace_table(original, table)
    else:
        # 清单被误删时的最小兜底模板；正文仍建议人工补全
        print(f"警告：清单文件不存在，已创建最小模板：{MANIFEST}")
        updated = "# 可审计性清单（AUDITABILITY）\n\n" + replace_table("", table) + "\n"

    try:
        MANIFEST.write_text(updated, encoding="utf-8")
    except OSError as exc:
        print(f"错误：无法写入清单文件 {MANIFEST}：{exc}")
        return 1

    missing = [rel for rel, value in hashes.items() if value is None]
    print(f"已更新清单：{MANIFEST}")
    print(f"写入 {len(CORE_FILES)} 项文件哈希。")
    if missing:
        print("以下文件不存在，已标记无法计算：" + "、".join(missing))
    return 0


def do_verify():
    """校验模式：比对记录哈希与当前文件哈希，打印人读表格并返回退出码。"""
    if not MANIFEST.is_file():
        print(f"错误：找不到清单文件 {MANIFEST}")
        print("提示：请先运行 python3 tools/verify_build.py --update 生成哈希清单。")
        return 1

    try:
        manifest_text = MANIFEST.read_text(encoding="utf-8")
    except OSError as exc:
        print(f"错误：无法读取清单文件 {MANIFEST}：{exc}")
        return 1

    recorded = parse_manifest(manifest_text)
    if not recorded:
        print("警告：清单中未解析到任何有效的 SHA-256 记录。")
        print("提示：运行 python3 tools/verify_build.py --update 写入真实哈希。")

    # 收集每项的校验结果：(相对路径, 结果, 说明)
    results = []
    for rel_path, _, _ in CORE_FILES:
        target = ROOT / rel_path
        if not target.is_file():
            results.append((rel_path, "MISSING", "文件本身不存在"))
            continue
        try:
            actual = compute_sha256(target)
        except OSError as exc:
            results.append((rel_path, "MISSING", f"读取失败：{exc}"))
            continue

        expected = recorded.get(rel_path)
        if expected is None:
            results.append((rel_path, "MISSING", "清单中缺少该文件的哈希记录"))
        elif expected == actual:
            results.append((rel_path, "MATCH", "记录与当前文件完全一致"))
        else:
            results.append(
                (rel_path, "MISMATCH",
                 f"记录 {short_hash(expected)} ≠ 当前 {short_hash(actual)}")
            )

    # 打印对齐表格：说明列放在最右，避免中文宽度影响可读性
    name_width = max(display_width(item[0]) for item in results)
    name_width = max(name_width, display_width("文件"))
    status_width = max(display_width(item[1]) for item in results)
    status_width = max(status_width, display_width("结果"))

    print("=" * 72)
    print("AGI Engine · 可审计性构建校验")
    print(f"仓库根目录：{ROOT}")
    print(f"清单文件：{MANIFEST}")
    print("-" * 72)
    print(pad("文件", name_width) + "  " + pad("结果", status_width) + "  说明")
    print("-" * 72)
    for name, status, note in results:
        print(pad(name, name_width) + "  " + pad(status, status_width) + "  " + note)
    print("-" * 72)

    # 统计各类结果
    matches = sum(1 for _, status, _ in results if status == "MATCH")
    mismatches = sum(1 for _, status, _ in results if status == "MISMATCH")
    missing = sum(1 for _, status, _ in results if status == "MISSING")

    # 清单里若出现不在核心清单中的条目，额外提示，避免遗漏被审计对象
    known = {rel for rel, _, _ in CORE_FILES}
    unknown = sorted(set(recorded) - known)
    if unknown:
        print("提示：清单含未知条目（不在核心文件清单中）：" + "、".join(unknown))

    print(
        f"校验完成：{matches} 项 MATCH，{mismatches} 项 MISMATCH，"
        f"{missing} 项 MISSING（共 {len(results)} 项）。"
    )
    if mismatches or missing:
        print("结论：校验未通过，当前版本与清单不一致，请勿直接信任。")
        print("处理：确认文件变动是否有意发布；若是，运行 --update 更新清单并提交 git。")
        return 1
    print("结论：全部匹配，清单与当前构建产物一致。")
    return 0


def main():
    """入口：解析参数并分派到更新或校验流程。"""
    parser = argparse.ArgumentParser(
        description="校验 AGI Engine 核心文件的 SHA-256 是否与可审计性清单一致。"
    )
    parser.add_argument(
        "--update",
        action="store_true",
        help="用当前文件的真实哈希重写 AUDITABILITY.md 中的哈希表格（不会改动正文）",
    )
    args = parser.parse_args()
    return do_update() if args.update else do_verify()


if __name__ == "__main__":
    sys.exit(main())
