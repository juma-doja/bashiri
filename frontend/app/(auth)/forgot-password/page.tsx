"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import { BashiriButton } from "@/components/ui/Button";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { requestPasswordReset } from "@/lib/api/auth";
import { isNetworkError, showNetworkErrorToast } from "@/lib/toast-utils";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("+255");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    setError("");
    if (!/^\+255\d{9}$/.test(phone)) {
      setError("Namba ya simu si sahihi. Andika tarakimu 9 baada ya +255.");
      return;
    }
    setLoading(true);
    try {
      await requestPasswordReset(phone, message);
      setSubmitted(true);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Imeshindikana kutuma ombi. Jaribu tena.");
      if (isNetworkError(e)) showNetworkErrorToast();
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      className="bashiri-auth-card bashiri-form-light rounded-3xl p-5 sm:p-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {submitted ? (
        <div className="py-4 text-center" role="status">
          <CheckCircle2 size={40} className="mx-auto mb-4" style={{ color: "var(--status-success)" }} aria-hidden="true" />
          <h1 className="mb-2 text-lg font-black" style={{ color: "var(--text-1)" }}>Ombi Limepokewa</h1>
          <p className="mb-6 text-sm" style={{ color: "var(--text-2)" }}>
            Timu yetu itawasiliana nawe kupitia namba yako ya simu ndani ya muda mfupi
            kukusaidia kubadilisha password.
          </p>
          <BashiriButton className="w-full" onClick={() => router.push("/login")}>
            Rudi kwenye Login
          </BashiriButton>
        </div>
      ) : (
        <div className="space-y-4">
          <h1 className="text-xl font-black" style={{ color: "var(--text-1)" }}>Umesahau Password?</h1>
          <p className="text-sm" style={{ color: "var(--text-2)" }}>
            Weka namba yako ya simu. Kwa sababu hatuna huduma ya SMS/Email ya moja kwa moja
            kwa sasa, timu yetu itakupigia/kukutumia ujumbe kukusaidia kwa mkono.
          </p>
          <PhoneInput label="Namba ya Simu" value={phone} onChange={setPhone} />
          <div>
            <label htmlFor="reset-message" className="mb-1.5 block text-xs font-medium" style={{ color: "var(--field-label)" }}>
              Maelezo ya ziada (hiari)
            </label>
            <textarea
              id="reset-message"
              className="w-full rounded-2xl border px-4 py-3 text-base outline-none focus:ring-2"
              style={{
                background: "var(--field-bg)",
                color: "var(--field-text)",
                borderColor: "var(--field-border)",
                // @ts-expect-error CSS custom property for Tailwind ring colour
                "--tw-ring-color": "var(--field-focus)",
              }}
              placeholder="Mfano: 'Sikumbuki password yangu tangu wiki iliyopita'"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-xl px-3 py-2 text-xs font-semibold"
              style={{ color: "var(--status-danger)", background: "var(--status-danger-soft)" }}
            >
              {error}
            </p>
          )}
          <BashiriButton className="w-full" size="lg" loading={loading} onClick={handleSubmit}>
            Tuma Ombi →
          </BashiriButton>
          <button
            type="button"
            className="min-h-11 w-full text-center text-sm font-semibold"
            style={{ color: "var(--text-2)" }}
            onClick={() => router.push("/login")}
          >
            Rudi kwenye Login
          </button>
        </div>
      )}
    </motion.div>
  );
}
