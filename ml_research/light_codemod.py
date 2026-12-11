"""
Dark -> Bashiri light theme codemod for the Next.js frontend.

Rewrites Tailwind classes and inline style values that assume a black page
into the shared tokens of styles/bashiri-theme.css. Deliberately conservative:
  * strong brand surfaces (navy / gradient / media overlays) keep white text
  * modal/media backdrops (bg-black/40+) are kept
  * already-migrated routes are skipped (see SKIP)

usage: python light_codemod.py <frontend_dir> [--dry] [paths...]
"""
import os
import re
import sys

ROOT = sys.argv[1]
DRY = "--dry" in sys.argv
ONLY = [a for a in sys.argv[2:] if not a.startswith("--")]

SKIP = [
    # migrated in roadmap phases 0-2 / auth
    "app/(main)/create/", "app/(main)/matches/", "app/(main)/match/",
    "app/(auth)/", "components/ui/Input.tsx", "components/ui/PhoneInput.tsx",
    "components/ui/DateInput.tsx", "components/predictions/ProbabilitySourceBadge.tsx",
]

# className contains one of these -> element sits on a strong/dark surface: keep white text
STRONG_BG = re.compile(
    r"bg-\[var\(--brand-(?:blue|blue-strong|primary|orange|orange-strong|charcoal)\)\]|"
    r"bg-(?:blue|indigo|red|green|emerald|rose)-[5-9]00|bg-gradient-|bg-\[#(?:24358F|3043B8|0A1628|20211F)\]|"
    r"bg-black/[4-9]0|bg-black\b(?!/)|bg-\[var\(--status-(?:success|danger|info|warning)\)\]"
)
OVERLAY = re.compile(r"\b(?:absolute|fixed)\b[^\"'`]*\binset-0\b")
PAGE_ROOT = re.compile(r"\bmin-h-(?:screen|dvh)\b")

DARK_HEX = ("151515|111218|111111|111|101612|0d1410|05070B|050508|0a0a0a|0A0A0A|0A0A0F|1A1A1A|1a1a1a|"
            "1A1A24|161616|121212|0f0f0f|0F0F0F|181818|1c1c1c|1C1C1C|0b0f0c|0B0F0C|0a0f0b|101010|"
            "0d0d0d|141414|17171c|111118|0c0c0c")
NEON_GREEN = "61d7a5|00FF87|00ff87|79e5b8|7ae2b5|00C878|00c878|4ade80|34D399|34d399"
PALE_GOLD = "D4AF37|d4af37|F5D98B|f5d98b|D4A72C|d4a72c|F3D56A|f3d56a|e8bd5a|E8BD5A|F5A623|f5a623|FFD700|ffd700"
SALMON = "f18f75|F18F75|f3a28c|F3A28C|ff6b6b|FF6B6B|FF4757|ff4757|f87171|F87171"


def white_text_token(op):
    if op is None or op >= 80:
        return "text-[var(--text-1)]"
    if op >= 55:
        return "text-[var(--text-2)]"
    return "text-[var(--text-3)]"


def rewrite_classes(cls):
    strong = bool(STRONG_BG.search(cls))
    overlay = bool(OVERLAY.search(cls))
    page_root = bool(PAGE_ROOT.search(cls))
    toks = cls.split(" ")
    out = []
    for t in toks:
        prefix, _, core = t.rpartition(":")
        p = prefix + ":" if prefix else ""
        new = core
        m = re.fullmatch(r"text-white(?:/(\d{1,3}))?", core)
        if m and not strong and not overlay:
            new = white_text_token(int(m.group(1)) if m.group(1) else None)
        elif re.fullmatch(r"placeholder-white(?:/\d+)?|placeholder:text-white(?:/\d+)?", core):
            new = "placeholder-[var(--text-3)]"
        elif re.fullmatch(r"border-white/(\d{1,3})", core) and not strong:
            new = "border-[var(--border-1)]"
        elif re.fullmatch(r"divide-white/\d{1,3}", core):
            new = "divide-[var(--border-1)]"
        elif re.fullmatch(r"bg-white/(\d{1,2})", core) and not strong and not overlay:
            op = int(core.split("/")[1])
            if op <= 8:
                new = "bg-[var(--surface-1)]"
            elif op <= 30:
                new = "bg-[var(--surface-2)]"
        elif re.fullmatch(rf"bg-\[#(?:{DARK_HEX})\](?:/\d+)?", core):
            new = "bg-[var(--surface-0)]" if page_root else "bg-[var(--surface-1)]"
        elif re.fullmatch(r"bg-(?:gray|zinc|slate|neutral|stone)-(?:8|9)\d\d(?:/\d+)?", core):
            new = "bg-[var(--surface-0)]" if page_root else "bg-[var(--surface-1)]"
        elif core == "bg-black" and page_root:
            new = "bg-[var(--surface-0)]"
        elif re.fullmatch(r"bg-black/(?:5|10|20|30)", core) and not overlay:
            new = "bg-[var(--surface-2)]"
        elif re.fullmatch(r"(?:from|via|to)-(?:gray|zinc|slate|neutral)-(?:8|9)\d\d(?:/\d+)?", core) or \
                re.fullmatch(rf"(?:from|via|to)-\[#(?:{DARK_HEX})\](?:/\d+)?", core) or core in ("to-black", "from-black", "via-black"):
            if not overlay:
                kind = core.split("-")[0]
                new = f"{kind}-[var(--surface-1)]"
        elif re.fullmatch(r"text-(?:gray|zinc|slate|neutral)-(?:2|3)00", core):
            new = "text-[var(--text-2)]"
        elif re.fullmatch(r"text-(?:gray|zinc|slate|neutral)-(?:4|5|6)00", core):
            new = "text-[var(--text-3)]"
        elif re.fullmatch(r"border-(?:gray|zinc|slate|neutral)-(?:7|8|9)00(?:/\d+)?", core):
            new = "border-[var(--border-1)]"
        elif re.fullmatch(rf"text-\[#(?:{NEON_GREEN})\]", core) and not strong:
            new = "text-[var(--status-success)]"
        elif re.fullmatch(rf"text-\[#(?:{PALE_GOLD})\]", core) and not strong:
            new = "text-[var(--brand-gold-text)]"
        elif re.fullmatch(rf"text-\[#(?:{SALMON})\]", core) and not strong:
            new = "text-[var(--status-danger)]"
        elif re.fullmatch(rf"border-\[#(?:{NEON_GREEN})\](?:/\d+)?", core):
            new = "border-[var(--status-success)]"
        elif re.fullmatch(rf"bg-\[#(?:{NEON_GREEN})\]/\d+", core):
            new = "bg-[var(--status-success-soft)]"
        elif re.fullmatch(rf"border-\[#(?:{PALE_GOLD})\](?:/\d+)?", core):
            new = "border-[var(--border-gold)]"
        elif re.fullmatch(rf"bg-\[#(?:{PALE_GOLD})\]/\d+", core):
            new = "bg-[var(--surface-cream)]"
        elif re.fullmatch(rf"border-\[#(?:{SALMON})\](?:/\d+)?", core):
            new = "border-[var(--status-danger)]"
        elif re.fullmatch(rf"bg-\[#(?:{SALMON})\]/\d+", core):
            new = "bg-[var(--status-danger-soft)]"
        elif core.startswith("shadow-black"):
            new = core.replace("shadow-black", "shadow-[rgba(32,33,31,0.12)]").split("/")[0]
        # keep untouched tokens byte-identical (e.g. a ternary ':' inside `${...}`)
        out.append(p + new if new != core else t)
    return " ".join(out)


CLASS_ATTR = re.compile(r'(className\s*=\s*)(\"[^\"]*\"|\'[^\']*\'|\{`[^`]*`\})')
# string literals inside clsx()/cn()/template classNames
CLASS_LIT = re.compile(r'(?<=[\(\s,?:])(\"(?:[^\"\n]*\b(?:text|bg|border|from|to|via)-[^\"\n]*)\")')


def rgba_alpha(s):
    m = re.search(r"rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)", s)
    return float(m.group(1)) if m else 1.0


def rewrite_style_value(prop, val):
    v = val.strip()
    low = v.lower().replace(" ", "")
    white = low.startswith("rgba(255,255,255") or low in ("white", "#fff", "#ffffff")
    if prop == "color":
        if low.startswith("rgba(255,255,255"):
            a = rgba_alpha(v) * 100
            return "var(--text-1)" if a >= 80 else "var(--text-2)" if a >= 55 else "var(--text-3)"
        if re.fullmatch(rf"#(?:{NEON_GREEN})", v):
            return "var(--status-success)"
        if re.fullmatch(rf"#(?:{PALE_GOLD})", v):
            return "var(--brand-gold-text)"
        if re.fullmatch(rf"#(?:{SALMON})", v) or low.startswith("rgba(255,100,100") or low.startswith("rgba(255,71,87"):
            return "var(--status-danger)"
        return None
    if prop in ("background", "backgroundColor"):
        if re.fullmatch(rf"#(?:{DARK_HEX})", v) or low.startswith("rgba(17,17,17") or low.startswith("rgba(10,10,10") \
                or low.startswith("rgba(20,20,20") or low.startswith("rgba(26,26,26"):
            return "var(--surface-1)"
        if low.startswith("rgba(255,255,255"):
            a = rgba_alpha(v)
            if a <= 0.08:
                return "var(--surface-1)"
            if a <= 0.3:
                return "var(--surface-2)"
            return None
        if low.startswith("rgba(0,255,135") or low.startswith("rgba(0,200,120") or low.startswith("rgba(34,197,94"):
            return "var(--status-success-soft)"
        if low.startswith("rgba(255,100,100") or low.startswith("rgba(255,71,87"):
            return "var(--status-danger-soft)"
        if low.startswith("rgba(255,200,50"):
            return "var(--status-warning-soft)"
        return None
    if prop in ("border", "borderTop", "borderBottom", "borderLeft", "borderRight", "borderColor"):
        def col(c):
            cl = c.lower().replace(" ", "")
            if cl.startswith("rgba(255,255,255"):
                return "var(--border-1)"
            if cl.startswith("rgba(0,255,135") or cl.startswith("rgba(0,200,120") or cl.startswith("rgba(34,197,94"):
                return "var(--status-success)"
            if cl.startswith("rgba(255,100,100") or cl.startswith("rgba(255,71,87"):
                return "var(--status-danger)"
            if cl.startswith("rgba(255,200,50"):
                return "var(--status-warning)"
            return None
        m = re.search(r"rgba\([^)]*\)", v)
        if m and col(m.group(0)):
            return v.replace(m.group(0), col(m.group(0)))
        return None
    return None


STYLE_PAIR = re.compile(r'\b(color|background|backgroundColor|border|borderTop|borderBottom|borderLeft|borderRight|borderColor)\s*:\s*"([^"]+)"')


def process(path):
    src = open(path, encoding="utf-8").read()
    s = CLASS_ATTR.sub(lambda m: m.group(1) + m.group(2)[0] + rewrite_classes(m.group(2)[1:-1]) + m.group(2)[-1]
                       if not m.group(2).startswith("{`") else m.group(1) + "{`" + rewrite_classes(m.group(2)[2:-2]) + "`}", src)
    s = CLASS_LIT.sub(lambda m: '"' + rewrite_classes(m.group(1)[1:-1]) + '"', s)

    def style_sub(m):
        new = rewrite_style_value(m.group(1), m.group(2))
        return f'{m.group(1)}: "{new}"' if new else m.group(0)
    s = STYLE_PAIR.sub(style_sub, s)
    if s != src:
        if not DRY:
            open(path, "w", encoding="utf-8").write(s)
        return True
    return False


def main():
    targets = []
    if ONLY:
        for a in ONLY:
            p = os.path.join(ROOT, a)
            if os.path.isdir(p):
                for d, _, fs in os.walk(p):
                    targets += [os.path.join(d, f) for f in fs if f.endswith(".tsx")]
            else:
                targets.append(p)
    else:
        for top in ("app", "components"):
            for d, _, fs in os.walk(os.path.join(ROOT, top)):
                targets += [os.path.join(d, f) for f in fs if f.endswith(".tsx")]
    changed = 0
    for t in sorted(targets):
        rel = os.path.relpath(t, ROOT).replace("\\", "/")
        if any(rel.startswith(sk) or rel == sk for sk in SKIP):
            continue
        if process(t):
            changed += 1
            print(("would change " if DRY else "changed ") + rel)
    print(f"{'would change' if DRY else 'changed'} {changed} files")


if __name__ == "__main__":
    main()
