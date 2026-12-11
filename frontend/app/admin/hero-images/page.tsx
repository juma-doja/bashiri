"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getHeroImageConfigs,
  updateHeroImageConfig,
  getHeroImageUploadSignature,
  uploadHeroImageToCloudinary,
  AdminHeroImageConfig,
} from "@/lib/api/admin";
import { BashiriButton } from "@/components/ui/Button";
import { Upload, ArrowLeft, RefreshCw, AlertCircle, ImageOff, X, RotateCcw, CheckCircle2 } from "lucide-react";
import { HERO_FALLBACK_IMAGE } from "@/components/home/heroFallback";

const SLIDE_TYPE_LABELS: Record<string, string> = {
  top_pick: "Top Pick - Mechi ya Leo",
  derby: "Derby - Mechi Kubwa",
  track_record: "Track Record - Takwimu ya AI",
  pro: "PRO - Subscription Promotion",
  mic: "Fan of Match - MIC",
  did_you_know: "Did You Know - Facts",
};

function readError(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (error.message === "AUTH_REQUIRED") return "Session ya admin imeisha. Tafadhali login tena.";
  try {
    const parsed = JSON.parse(error.message) as Record<string, string[] | string>;
    return Object.values(parsed).flat().join(" ");
  } catch {
    return error.message || fallback;
  }
}

function HeroPreview({ url, label }: { url: string; label: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  const src = url && !broken ? url : HERO_FALLBACK_IMAGE;
  return (
    <div className="relative h-40 w-full shrink-0 overflow-hidden sm:h-auto sm:min-h-36 sm:w-56">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={label} className="absolute inset-0 h-full w-full object-cover" onError={() => setBroken(true)} />
      <span
        className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow"
        style={
          url && broken
            ? { background: "#DC2626", color: "#FFFFFF" }
            : url
              ? { background: "#15803D", color: "#FFFFFF" }
              : { background: "#FFFFFF", color: "var(--text-1)" }
        }
      >
        {url && broken ? "Picha imevunjika" : url ? "Picha yako" : "Default ya app"}
      </span>
      {url && broken && (
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-[#DC2626] px-2 py-1 text-[10px] font-bold text-white">
          <ImageOff size={12} /> Haipatikani Cloudinary — users wanaona default. Pakia upya.
        </div>
      )}
    </div>
  );
}

export default function AdminHeroImagesPage() {
  const router = useRouter();
  const [configs, setConfigs] = useState<AdminHeroImageConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      setConfigs(await getHeroImageConfigs());
    } catch (err) {
      setError(readError(err, "Imeshindwa kupata picha za hero."));
    } finally {
      setLoading(false);
    }
  }

  async function handleFileUpload(slideType: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setBusy((prev) => ({ ...prev, [slideType]: true }));
    setError(null);
    setNotice(null);
    try {
      const sig = await getHeroImageUploadSignature();
      const url = await uploadHeroImageToCloudinary(file, sig);
      await updateHeroImageConfig(slideType, { image_url: url });
      await load();
      setNotice(`${SLIDE_TYPE_LABELS[slideType]}: picha mpya imehifadhiwa na sasa inaonekana kwa users.`);
    } catch (err) {
      setError(`${SLIDE_TYPE_LABELS[slideType]}: ${readError(err, "Imeshindikana kupakia picha.")}`);
    } finally {
      setBusy((prev) => ({ ...prev, [slideType]: false }));
    }
  }

  async function resetToDefault(slideType: string) {
    if (!window.confirm(`Rudisha ${SLIDE_TYPE_LABELS[slideType]} kwenye picha ya default ya app?`)) return;
    setBusy((prev) => ({ ...prev, [slideType]: true }));
    setError(null);
    setNotice(null);
    try {
      await updateHeroImageConfig(slideType, { image_url: "" });
      await load();
      setNotice(`${SLIDE_TYPE_LABELS[slideType]}: imerudishwa kwenye default.`);
    } catch (err) {
      setError(readError(err, "Imeshindwa kurudisha default."));
    } finally {
      setBusy((prev) => ({ ...prev, [slideType]: false }));
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} aria-label="Rudi nyuma">
            <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
          </button>
          <h1 className="text-2xl font-black">Picha za Hero</h1>
        </div>
        <BashiriButton size="md" onClick={() => void load()} loading={loading}>
          <RefreshCw size={16} className="mr-2" />
          Refresh
        </BashiriButton>
      </div>

      <p className="mb-5 text-xs leading-5" style={{ color: "var(--text-2)" }}>
        Picha za slides za kiotomatiki (Top Pick, Derby, Track Record, PRO, Fan of Match, Did You Know).
        Ukipakia picha inaonekana kwa users mara moja. Kama hakuna picha (au picha imevunjika), users wanaona
        picha ya default ya app — slide haitakuwa tupu tena. Tumia JPG, PNG au WebP hadi 10MB, landscape (mfano 1600×900).
      </p>

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--status-danger)]">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Funga"><X size={14} /></button>
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-[#15803D] bg-[var(--status-success-soft)] px-3 py-2.5 text-sm font-semibold text-[#14532D]">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Funga"><X size={14} /></button>
        </div>
      )}

      {loading && configs.length === 0 ? (
        <div className="flex min-h-[240px] items-center justify-center text-sm text-[var(--text-2)]">Inapakia...</div>
      ) : (
        <div className="space-y-4">
          {Object.keys(SLIDE_TYPE_LABELS).map((slideType) => {
            const config = configs.find((c) => c.slide_type === slideType);
            const imageUrl = config?.image_url || "";
            const isBusy = !!busy[slideType];

            return (
              <div
                key={slideType}
                className="flex flex-col overflow-hidden rounded-2xl sm:flex-row"
                style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}
              >
                <HeroPreview url={imageUrl} label={SLIDE_TYPE_LABELS[slideType]} />

                <div className="flex-1 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[var(--brand-blue-strong)]">{SLIDE_TYPE_LABELS[slideType]}</p>
                    <p className="font-mono text-[10px]" style={{ color: "var(--text-2)" }}>{slideType}</p>
                  </div>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    ref={(element) => { inputs.current[slideType] = element; }}
                    className="hidden"
                    onChange={(e) => void handleFileUpload(slideType, e)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => inputs.current[slideType]?.click()}
                      disabled={isBusy}
                      className="flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue-strong)] px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                    >
                      <Upload size={13} />
                      {isBusy ? "Inapakia..." : imageUrl ? "Badilisha Picha" : "Pakia Picha"}
                    </button>
                    {imageUrl && (
                      <>
                        <a
                          href={imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-[var(--border-2)] bg-white px-3 py-2 text-xs font-bold text-[var(--brand-blue-strong)]"
                        >
                          Angalia Full
                        </a>
                        <button
                          type="button"
                          onClick={() => void resetToDefault(slideType)}
                          disabled={isBusy}
                          className="flex items-center gap-1.5 rounded-lg border border-[var(--border-2)] bg-white px-3 py-2 text-xs font-bold text-[var(--status-danger)] disabled:opacity-60"
                        >
                          <RotateCcw size={13} /> Default
                        </button>
                      </>
                    )}
                  </div>

                  {config?.updated_at && (
                    <p className="mt-2 text-[11px]" style={{ color: "var(--text-2)" }}>
                      Imesasishwa: {new Date(config.updated_at).toLocaleString("sw-TZ")}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
