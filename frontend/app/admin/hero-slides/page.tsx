"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getAdminHeroSlides, createHeroSlide, updateHeroSlide, deleteHeroSlide,
  getHeroImageUploadSignature, uploadHeroImageToCloudinary, AdminHeroSlide,
} from "@/lib/api/admin";
import { BashiriButton } from "@/components/ui/Button";
import { Plus, X, Trash2, Upload, ArrowLeft, AlertCircle, ImageOff } from "lucide-react";

const DEFAULT_ACCENT = "#FFD400";
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

type SlideForm = {
  title: string;
  subtitle: string;
  image_url: string;
  cta_label: string;
  route: string;
  accent_color: string;
  starts_at: string;
  ends_at: string;
  order: number;
  is_active: boolean;
};

const EMPTY_FORM: SlideForm = {
  title: "", subtitle: "", image_url: "", cta_label: "Angalia", route: "",
  accent_color: DEFAULT_ACCENT, starts_at: "", ends_at: "", order: 0, is_active: true,
};

/** ISO from the API -> value a datetime-local input accepts (local time). */
function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** datetime-local value (local time) -> ISO with timezone for the API. */
function toIso(local: string) {
  if (!local) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function errorMessage(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (error.message === "AUTH_REQUIRED") return "Session ya admin imeisha. Tafadhali login tena.";
  try {
    const parsed = JSON.parse(error.message) as Record<string, string[] | string>;
    return Object.entries(parsed)
      .map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(" ") : value}`)
      .join(" · ");
  } catch {
    return error.message || fallback;
  }
}

function slideState(slide: AdminHeroSlide) {
  const now = Date.now();
  if (!slide.is_active) return { label: "Imezimwa", bg: "var(--status-danger-soft)", fg: "var(--status-danger)" };
  if (slide.ends_at && new Date(slide.ends_at).getTime() < now) {
    return { label: "Muda umeisha — haionekani", bg: "var(--status-warning-soft)", fg: "var(--status-warning)" };
  }
  if (slide.starts_at && new Date(slide.starts_at).getTime() > now) {
    return { label: "Inasubiri kuanza", bg: "var(--brand-blue-soft)", fg: "var(--brand-blue-strong)" };
  }
  return { label: "Inaonekana kwa users", bg: "#15803D", fg: "#FFFFFF" };
}

function SlideThumb({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <div className="flex h-24 w-28 shrink-0 flex-col items-center justify-center gap-1 bg-[var(--status-danger-soft)] px-2 text-center text-[10px] font-bold text-[var(--status-danger)]">
        <ImageOff size={18} />
        {src ? "Picha haipatikani — pakia upya" : "Hakuna picha"}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="h-24 w-28 shrink-0 object-cover" loading="lazy" onError={() => setBroken(true)} />;
}

export default function AdminHeroSlidesPage() {
  const router = useRouter();
  const [slides, setSlides] = useState<AdminHeroSlide[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<SlideForm>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { void load(); }, []);

  async function load() {
    try {
      setSlides(await getAdminHeroSlides());
    } catch (err) {
      setError(errorMessage(err, "Imeshindwa kupakia slides."));
    }
  }

  function openNew() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setError(null);
    setPreviewBroken(false);
    setShowForm(true);
  }

  function openEdit(slide: AdminHeroSlide) {
    setForm({
      title: slide.title, subtitle: slide.subtitle, image_url: slide.image_url,
      cta_label: slide.cta_label, route: slide.route,
      accent_color: HEX_COLOR.test(slide.accent_color) ? slide.accent_color : DEFAULT_ACCENT,
      starts_at: toLocalInput(slide.starts_at), ends_at: toLocalInput(slide.ends_at),
      order: slide.order, is_active: slide.is_active,
    });
    setEditingId(slide.id);
    setError(null);
    setPreviewBroken(false);
    setShowForm(true);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const sig = await getHeroImageUploadSignature();
      const url = await uploadHeroImageToCloudinary(file, sig);
      setPreviewBroken(false);
      setForm((prev) => ({ ...prev, image_url: url }));
    } catch (err) {
      setError(errorMessage(err, "Imeshindwa kupakia picha."));
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (form.ends_at && form.starts_at && new Date(form.ends_at) <= new Date(form.starts_at)) {
      setError("Tarehe ya kuisha lazima iwe baada ya tarehe ya kuanza.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        accent_color: HEX_COLOR.test(form.accent_color) ? form.accent_color : DEFAULT_ACCENT,
        starts_at: toIso(form.starts_at),
        ends_at: toIso(form.ends_at),
      } as unknown as Partial<AdminHeroSlide>;
      if (editingId) await updateHeroSlide(editingId, payload);
      else await createHeroSlide(payload);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Imeshindwa kuhifadhi slide."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slide: AdminHeroSlide) {
    if (!window.confirm(`Futa slide "${slide.title}"? Haiwezi kurudishwa.`)) return;
    try {
      await deleteHeroSlide(slide.id);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Imeshindwa kufuta slide."));
    }
  }

  async function toggleActive(slide: AdminHeroSlide) {
    try {
      await updateHeroSlide(slide.id, { is_active: !slide.is_active });
      await load();
    } catch (err) {
      setError(errorMessage(err, "Imeshindwa kubadilisha hali ya slide."));
    }
  }

  const fieldClass = "w-full rounded-xl px-3 py-2.5 text-sm text-[var(--text-1)] outline-none";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} aria-label="Rudi nyuma">
            <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
          </button>
          <h1 className="text-2xl font-black">Hero Carousel</h1>
        </div>
        <BashiriButton size="md" onClick={openNew}><Plus size={16} /> Slide Mpya</BashiriButton>
      </div>

      <p className="mb-6 text-xs" style={{ color: "var(--text-2)" }}>
        Hizi ni &quot;custom slides&quot; (matangazo). Zinaonekana kwa users zikiwa <b>Active</b> na ndani ya
        muda uliowekwa. Picha za slides za kiotomatiki (Mechi ya Leo, Derby, n.k.) zinabadilishwa kwenye
        ukurasa wa <button type="button" onClick={() => router.push("/admin/hero-images")} className="font-bold text-[var(--brand-blue-strong)] underline">Picha za Hero</button>.
      </p>

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--status-danger)]">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Funga"><X size={14} /></button>
        </div>
      )}

      {showForm && (
        <div className="mb-6 max-w-lg space-y-4 rounded-2xl p-5 sm:p-6" style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black">{editingId ? "Hariri Slide" : "Slide Mpya"}</h2>
            <button onClick={() => setShowForm(false)} aria-label="Funga fomu"><X size={16} style={{ color: "var(--text-2)" }} /></button>
          </div>

          <div>
            <input type="file" accept="image/jpeg,image/png,image/webp" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-60"
              style={{ background: "var(--brand-blue-strong)" }}
            >
              {uploading ? "Inapakia picha..." : <><Upload size={16} /> {form.image_url ? "Badilisha Picha" : "Pakia Picha"}</>}
            </button>
            <p className="mt-1.5 text-[11px] text-[var(--text-2)]">JPG, PNG au WebP · hadi 10MB · bora 1600×900 (landscape).</p>
            {form.image_url && !previewBroken && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.image_url} alt="preview" className="mt-2 h-36 w-full rounded-xl object-cover" onError={() => setPreviewBroken(true)} />
            )}
            {form.image_url && previewBroken && (
              <p className="mt-2 rounded-xl bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-bold text-[var(--status-danger)]">
                Picha hii haipatikani tena Cloudinary — pakia picha mpya.
              </p>
            )}
          </div>

          <input className={fieldClass} placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={fieldClass} placeholder="Subtitle" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input className={fieldClass} placeholder="CTA Label" value={form.cta_label} onChange={(e) => setForm({ ...form, cta_label: e.target.value })} />
            <input className={fieldClass} placeholder="Route (mfano /subscribe)" value={form.route} onChange={(e) => setForm({ ...form, route: e.target.value })} />
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold" style={{ color: "var(--text-2)" }} htmlFor="slide-accent">Rangi ya subtitle:</label>
            <input id="slide-accent" type="color" value={HEX_COLOR.test(form.accent_color) ? form.accent_color : DEFAULT_ACCENT} onChange={(e) => setForm({ ...form, accent_color: e.target.value })} className="h-10 w-10 cursor-pointer rounded-lg" />
            <span className="font-mono text-xs text-[var(--text-2)]">{form.accent_color}</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-2)" }}>Inaanza (hiari)</label>
              <input type="datetime-local" className={fieldClass} value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-2)" }}>Inaisha (hiari)</label>
              <input type="datetime-local" className={fieldClass} value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
            </div>
          </div>
          <input type="number" className={fieldClass} placeholder="Order (0 = kwanza)" value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} />

          <BashiriButton className="w-full" loading={saving} disabled={!form.title || !form.image_url || uploading} onClick={handleSave}>
            {editingId ? "Hifadhi Mabadiliko" : "Tengeneza Slide"}
          </BashiriButton>
        </div>
      )}

      <div className="space-y-3">
        {slides.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[var(--border-2)] p-6 text-center text-sm text-[var(--text-2)]">Bado hakuna custom slide.</p>
        )}
        {slides.map((slide) => {
          const state = slideState(slide);
          return (
            <div key={slide.id} className="flex overflow-hidden rounded-2xl" style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}>
              <SlideThumb src={slide.image_url} alt={slide.title} />
              <div className="min-w-0 flex-1 p-3 sm:p-4">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-[var(--brand-blue-strong)]">{slide.title}</p>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: state.bg, color: state.fg }}>{state.label}</span>
                </div>
                <p className="mb-1 truncate text-xs" style={{ color: "var(--text-2)" }}>{slide.subtitle}</p>
                {(slide.starts_at || slide.ends_at) && (
                  <p className="mb-2 text-[11px] text-[var(--text-2)]">
                    {slide.starts_at ? new Date(slide.starts_at).toLocaleString("sw-TZ") : "—"} → {slide.ends_at ? new Date(slide.ends_at).toLocaleString("sw-TZ") : "bila mwisho"}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => openEdit(slide)} className="rounded-lg bg-[var(--brand-blue-strong)] px-3 py-1.5 text-xs font-bold text-white">Hariri</button>
                  <button onClick={() => toggleActive(slide)} className="rounded-lg border border-[var(--border-2)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--status-warning)]">
                    {slide.is_active ? "Zima" : "Washa"}
                  </button>
                  <button onClick={() => handleDelete(slide)} className="flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-bold text-white">
                    <Trash2 size={12} /> Futa
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
