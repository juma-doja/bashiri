(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const H = document.documentElement.scrollHeight;
  for (let y = 0; y < H; y += 900) { window.scrollTo(0, y); await sleep(120); }
  window.scrollTo(0, 0); await sleep(400);

  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const cache = new Map();
  const rgba = (c) => {
    if (!c || c === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    if (cache.has(c)) return cache.get(c);
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    const v = { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    cache.set(c, v); return v;
  };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const over = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const page = rgba(getComputedStyle(document.body).backgroundColor);

  const backdrop = (el) => {
    const layers = []; let media = false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage.includes('url(')) media = true;
      if (n.querySelector(':scope > img, :scope > video, :scope > picture') && n !== el) media = true;
      const c = rgba(cs.backgroundColor);
      if (c.a > 0) { layers.push(c); if (c.a >= 0.95) break; }
    }
    let bg = page.a ? page : { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    return { bg, media };
  };

  const text = [], mediaDark = [], icons = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || +cs.opacity < 0.2) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (own) {
      const fg = rgba(cs.color); const { bg, media } = backdrop(el);
      const col = over(fg, bg); const rt = ratio(col, bg);
      const big = parseFloat(cs.fontSize) >= 18.5 || (parseFloat(cs.fontSize) >= 14 && +cs.fontWeight >= 700);
      const label = el.textContent.trim().slice(0, 34);
      if (media) { if (lum(col) < 0.25 && !cs.textShadow.includes('rgb')) mediaDark.push(label); }
      else if (rt < (big ? 3 : 4.5)) text.push(`${rt.toFixed(1)} "${label}" fg ${cs.color} on ${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}`);
    }
    if (r.width >= 20 && r.width <= 64 && Math.abs(r.width - r.height) < 10 && el.querySelector(':scope > svg')) {
      const c = rgba(cs.backgroundColor);
      if (c.a > 0) {
        const b = over(c, page); const mx = Math.max(b.r, b.g, b.b), mn = Math.min(b.r, b.g, b.b);
        if ((mx + mn) / 510 > 0.72 && (mx - mn) / 255 < 0.35) {
          const ic = getComputedStyle(el.querySelector(':scope > svg')).color;
          if (!/^(rgb\(69, 74, 65\)|rgb\(90, 93, 85\))$/.test(ic)) icons.push(`${ic} on ${Math.round(b.r)},${Math.round(b.g)},${Math.round(b.b)} ${String(el.className).slice(0, 60)}`);
        }
      }
    }
  }
  const uniq = (a) => [...new Map(a.map((x) => [x, x])).values()];
  return {
    url: location.pathname,
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
    lowContrast: uniq(text).slice(0, 14), lowContrastCount: text.length,
    darkTextOnMedia: uniq(mediaDark).slice(0, 6),
    paleIcons: uniq(icons).slice(0, 6),
  };
})()
