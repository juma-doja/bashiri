"""
Pass 2: bright dark-theme TEXT colours -> readable light-theme tokens.
Touches only text colour (Tailwind text-[#..] and inline `color:`), never
backgrounds/borders, and skips elements that sit on strong/navy surfaces.

usage: python light_codemod_text.py <frontend_dir>
"""
import os
import re
import sys

ROOT = sys.argv[1]

MAP = {
    # sky / cyan -> brand navy
    "38bdf8": "var(--brand-blue-strong)", "0ea5e9": "var(--brand-blue-strong)", "60a5fa": "var(--brand-blue-strong)",
    "3b82f6": "var(--brand-blue-strong)", "22d3ee": "var(--brand-blue-strong)",
    # greens
    "4caf50": "var(--status-success)", "22c55e": "var(--status-success)", "10b981": "var(--status-success)",
    "16a34a": "var(--status-success)", "00e676": "var(--status-success)", "4ade80": "var(--status-success)",
    # reds
    "f44336": "var(--status-danger)", "ef4444": "var(--status-danger)", "ff5252": "var(--status-danger)",
    "ff4d4f": "var(--status-danger)", "dc2626": "var(--status-danger)",
    # ambers / yellows used as text
    "ffc107": "var(--status-warning)", "f59e0b": "var(--status-warning)", "fbbf24": "var(--status-warning)",
    "facc15": "var(--status-warning)", "ffd400": "var(--brand-gold-text)", "ffd54a": "var(--brand-gold-text)",
    # purples
    "a78bfa": "#6D28D9", "8b5cf6": "#6D28D9", "c084fc": "#6D28D9",
}
STRONG = re.compile(r"bg-\[var\(--brand-(?:blue|blue-strong|primary|charcoal)\)\]|bg-gradient-|bg-black/[4-9]0|bg-\[#(?:24358F|3043B8|0A1628|20211F)\]")

TW = re.compile(r"(?<![\w-])((?:[a-z]+:)*)text-\[#([0-9a-fA-F]{6})\]")
INLINE = re.compile(r'(\bcolor\s*:\s*)(["\'])#([0-9a-fA-F]{6})\2')
CLASS_ATTR = re.compile(r'className\s*=\s*(\"[^\"]*\"|\{`[^`]*`\})')


def fix_classes(cls):
    if STRONG.search(cls):
        return cls
    return TW.sub(lambda m: f"{m.group(1)}text-[{MAP[m.group(2).lower()]}]" if m.group(2).lower() in MAP else m.group(0), cls)


def process(path):
    src = open(path, encoding="utf-8").read()
    s = CLASS_ATTR.sub(lambda m: m.group(0).replace(m.group(1), fix_classes(m.group(1))), src)
    s = INLINE.sub(lambda m: f"{m.group(1)}{m.group(2)}{MAP[m.group(3).lower()]}{m.group(2)}" if m.group(3).lower() in MAP else m.group(0), s)
    if s != src:
        open(path, "w", encoding="utf-8").write(s)
        return True
    return False


changed = 0
for top in ("app", "components"):
    for d, _, fs in os.walk(os.path.join(ROOT, top)):
        for f in fs:
            if f.endswith(".tsx") and process(os.path.join(d, f)):
                changed += 1
                print("changed", os.path.relpath(os.path.join(d, f), ROOT))
print("changed", changed, "files")
