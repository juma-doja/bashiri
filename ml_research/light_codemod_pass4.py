"""
Pass 4: leftover inline/ternary white-on-dark values + coloured-button text restore.
usage: python light_codemod_pass4.py <frontend_dir>
"""
import os
import re
import sys

ROOT = sys.argv[1]


def lum(h):
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    f = lambda v: v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


WHITE_Q = re.compile(r"([\"'])rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*(0?\.\d+)\s*\)\1")


def line_pass(line):
    low = line.lower()
    # chart props
    if re.search(r"\bstroke\s*=|\bstroke\s*:", low) and "rgba(255" in low.replace(" ", ""):
        line = WHITE_Q.sub(lambda m: f"{m.group(1)}rgba(32,33,31,0.12){m.group(1)}" if float(m.group(2)) < 0.2 else f"{m.group(1)}var(--text-3){m.group(1)}", line)
    if re.search(r"\bfill\s*:", low):
        line = WHITE_Q.sub(lambda m: f"{m.group(1)}var(--text-3){m.group(1)}", line)
    # borders written as full shorthand
    line = re.sub(r"1px (solid|dashed) rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0?\.\d+\s*\)", r"1px \1 var(--border-1)", line)
    line = re.sub(r"(borderColor\s*:\s*)([\"'])rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0?\.\d+\s*\)\2", r"\1\2var(--border-1)\2", line)
    # background / generic quoted white tints (ternaries, maps)
    if re.search(r"background|bg\b|: *[\"']rgba\(255", low.replace(" ", "")) or "?" in line:
        def bg(m):
            a = float(m.group(2))
            if a <= 0.12:
                return f"{m.group(1)}var(--surface-2){m.group(1)}"
            if a <= 0.3:
                return f"{m.group(1)}var(--surface-3){m.group(1)}"
            return m.group(0)
        if re.search(r"background|bgcolor", low):
            line = WHITE_Q.sub(bg, line)
    # remaining quoted white text values (status maps, ternaries)
    def txt(m):
        a = float(m.group(2)) * 100
        return f"{m.group(1)}{'var(--text-1)' if a >= 80 else 'var(--text-2)' if a >= 55 else 'var(--text-3)'}{m.group(1)}"
    if not re.search(r"background|border|shadow|gradient|stroke", low):
        line = WHITE_Q.sub(txt, line)
    # textures: white dots -> charcoal dots
    line = re.sub(r"radial-gradient\(circle, rgba\(255,\s*255,\s*255,\s*0?\.\d+\) 1px", "radial-gradient(circle, rgba(32,33,31,0.05) 1px", line)
    line = re.sub(r"linear-gradient\(135deg, rgba\(255,255,255,0\.0\d\) 0%, rgba\(255,255,255,0\) 100%\)", "linear-gradient(135deg, var(--surface-1) 0%, var(--surface-1) 100%)", line)
    # sky selected chips -> brand navy
    line = line.replace("bg-[#38BDF8] text-[#06131a]", "bg-[var(--brand-blue-strong)] text-[var(--brand-on-primary)]")
    if "#38BDF8" in line and "#06131a" in line:
        line = line.replace("'#38BDF8'", "'var(--brand-blue-strong)'").replace('"#38BDF8"', '"var(--brand-blue-strong)"')
        line = line.replace("'#06131a'", "'var(--brand-on-primary)'").replace('"#06131a"', '"var(--brand-on-primary)"')
    line = re.sub(r"background:\s*(['\"])#38BDF8\1", r"background: \1var(--brand-blue-strong)\1", line)
    # chart dots stroked with page colour
    line = line.replace('stroke: "#111111"', 'stroke: "var(--surface-1)"')
    # hover/translucent white utilities
    line = re.sub(r"hover:bg-white/(?:5|10|\[0\.0\d\])\b", "hover:bg-[var(--surface-2)]", line)
    line = re.sub(r"(?<![\w-])bg-white/60\b", "bg-[var(--text-3)]", line)
    return line


def restore_white_on_colour(cls):
    m = re.search(r"(?<![\w:-])bg-\[#([0-9a-fA-F]{6})\]", cls)
    if m and lum(m.group(1)) < 0.28 and "text-[var(--text-1)]" in cls:
        return cls.replace("text-[var(--text-1)]", "text-white")
    return cls


def process(path):
    src = open(path, encoding="utf-8").read()
    out = [line_pass(l) for l in src.splitlines(keepends=True)]
    s = "".join(out)
    s = re.sub(r'(className\s*=\s*)(\"[^\"]*\"|\{`[^`]*`\})', lambda m: m.group(1) + restore_white_on_colour(m.group(2)), s)
    if s != src:
        open(path, "w", encoding="utf-8").write(s)
        return True
    return False


n = 0
for top in ("app", "components"):
    for d, _, fs in os.walk(os.path.join(ROOT, top)):
        for f in fs:
            p = os.path.join(d, f)
            rel = os.path.relpath(p, ROOT).replace("\\", "/")
            if f.endswith(".tsx") and not rel.startswith("app/(auth)/") and process(p):
                n += 1
print("changed", n, "files")
