"""
Pass 3: luminance-based cleanup of dark-theme leftovers.

  * bg-[#hex](/NN) with relative luminance < 0.05  -> surface tokens
  * bg-white/[0.0x], border-white/[0.xx], divide-white/[..] (bracket opacity)
  * light tint text (text-amber-100..300, text-yellow-100..300, text-emerald-200..300, text-sky-200..300)
  * quoted rgba(255,255,255,a) / '#fff' / 'white' text colours inside ternaries on colour lines
  * quoted light accent hex used as text on colour lines (#D4AF37 ...)
Skips elements/lines that sit on strong surfaces or media overlays.
"""
import os
import re
import sys

ROOT = sys.argv[1]
STRONG = re.compile(r"bg-gradient-|bg-\[var\(--brand-(?:blue|blue-strong|primary|charcoal)\)\]|bg-black/[4-9]0|bg-\[var\(--status-(?:success|danger|info|warning)\)\]")
OVERLAY = re.compile(r"\b(?:absolute|fixed)\b[^\"'`]*\binset-0\b")
PAGE_ROOT = re.compile(r"\bmin-h-(?:screen|dvh)\b|<main")


def lum(h):
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    f = lambda v: v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


LIGHT_TINT_TEXT = re.compile(r"text-(amber|yellow|orange)-(?:50|100|200|300)\b|text-(emerald|green|teal)-(?:100|200|300)\b|text-(sky|cyan|blue)-(?:100|200|300)\b|text-(rose|red)-(?:100|200|300)\b")
TINT_TOKEN = {"amber": "var(--brand-gold-text)", "yellow": "var(--brand-gold-text)", "orange": "var(--brand-gold-text)",
              "emerald": "var(--status-success)", "green": "var(--status-success)", "teal": "var(--status-success)",
              "sky": "var(--brand-blue-strong)", "cyan": "var(--brand-blue-strong)", "blue": "var(--brand-blue-strong)",
              "rose": "var(--status-danger)", "red": "var(--status-danger)"}


def fix_class_string(cls, line_ctx=""):
    if STRONG.search(cls):
        return cls
    overlay = bool(OVERLAY.search(cls))
    page = bool(PAGE_ROOT.search(cls)) or bool(PAGE_ROOT.search(line_ctx))

    def bg_hex(m):
        pre, hx = m.group(1), m.group(2)
        if overlay or lum(hx) >= 0.05:
            return m.group(0)
        return f"{pre}bg-[var(--surface-0)]" if page else f"{pre}bg-[var(--surface-1)]"
    cls = re.sub(r"((?:[a-z]+:)*)bg-\[#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\](?:/\d+|/\[[\d.]+\])?", bg_hex, cls)

    def white_br(m):
        pre, kind, op = m.group(1), m.group(2), float(m.group(3))
        if kind == "bg":
            if overlay:
                return m.group(0)
            return f"{pre}bg-[var(--surface-1)]" if op <= 0.08 else f"{pre}bg-[var(--surface-2)]"
        if kind in ("border", "divide"):
            return f"{pre}{kind}-[var(--border-1)]"
        if kind == "text":
            return f"{pre}text-[var(--text-1)]" if op >= 0.8 else f"{pre}text-[var(--text-2)]" if op >= 0.55 else f"{pre}text-[var(--text-3)]"
        return m.group(0)
    cls = re.sub(r"((?:[a-z]+:)*)(bg|border|divide|text)-white/\[(0?\.\d+)\]", white_br, cls)
    cls = LIGHT_TINT_TEXT.sub(lambda m: f"text-[{TINT_TOKEN[next(g for g in m.groups() if g)]}]", cls)
    cls = re.sub(r"\btext-white\b(?!/)", "text-[var(--text-1)]", cls) if not overlay and re.search(r"bg-\[var\(--surface", cls) else cls
    return cls


COLOR_LINE = re.compile(r"\bcolor\s*:|textColor|\bcolor=", re.I)
NOT_BG_LINE = re.compile(r"background|bgColor|border|shadow|gradient|fill:", re.I)


def fix_color_line(line):
    if not COLOR_LINE.search(line) or NOT_BG_LINE.search(line):
        return line

    def white(m):
        a = float(m.group(2)) * 100
        tok = "var(--text-1)" if a >= 80 else "var(--text-2)" if a >= 55 else "var(--text-3)"
        return f"{m.group(1)}{tok}{m.group(1)}"
    line = re.sub(r"([\"'])rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*(0?\.\d+)\s*\)\1", white, line)
    line = re.sub(r"([\"'])#(?:D4AF37|d4af37|F5A623|f5a623|E8BD5A|e8bd5a|FFD700|ffd700)\1", r"\1var(--brand-gold-text)\1", line)
    return line


def process(path):
    src = open(path, encoding="utf-8").read()
    out = []
    for line in src.splitlines(keepends=True):
        line = re.sub(r'(className\s*=\s*)(\"[^\"]*\"|\{`[^`]*`\})',
                      lambda m: m.group(1) + fix_class_string(m.group(2), line), line)
        line = re.sub(r'(?<=[\(\s,?:])(\"[^\"\n]*\b(?:bg|text|border)-[^\"\n]*\"|\'[^\'\n]*\b(?:bg|text|border)-[^\'\n]*\')',
                      lambda m: m.group(1)[0] + fix_class_string(m.group(1)[1:-1], line) + m.group(1)[-1], line)
        line = fix_color_line(line)
        out.append(line)
    s = "".join(out)
    if s != src:
        open(path, "w", encoding="utf-8").write(s)
        return True
    return False


SKIP = ("app/(auth)/",)
n = 0
for top in ("app", "components"):
    for d, _, fs in os.walk(os.path.join(ROOT, top)):
        for f in fs:
            p = os.path.join(d, f)
            rel = os.path.relpath(p, ROOT).replace("\\", "/")
            if f.endswith(".tsx") and not rel.startswith(SKIP) and process(p):
                n += 1
print("changed", n, "files")
