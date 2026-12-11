"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { BashiriButton } from "@/components/ui/Button";
import { BashiriInput } from "@/components/ui/Input";
import { BashiriDateInput } from "@/components/ui/DateInput";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { register, login } from "@/lib/api/auth";
import { useAuthStore } from "@/stores/auth.store";
import { consumeReturnTo } from "@/lib/return-to";
import { isNetworkError, showNetworkErrorToast } from "@/lib/toast-utils";
import { getPostAuthPath } from "@/lib/auth/onboarding";
import { FootballFieldLoader } from "@/components/ui/Skeleton";

type Tab = "login" | "register";

const isPhoneValid = (value: string) => /^\+255\d{9}$/.test(value);

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);

  const initialTab = searchParams.get("tab") === "register" ? "register" : "login";
  const [tab, setTab] = useState<Tab>(initialTab);
  const [registerStep, setRegisterStep] = useState(1);
  const [phone, setPhone] = useState("+255");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [username, setUsername] = useState("");
  const [dob, setDob] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    setError("");

    if (!isPhoneValid(phone)) {
      setError("Namba ya simu si sahihi. Andika kwa muundo +255712345678");
      return;
    }

    if (!password) {
      setError("Weka password yako ili kuingia");
      return;
    }

    setLoading(true);
    try {
      const data = await login(phone, password);
      setSession(data.access, data.refresh, data.user);
      router.push(consumeReturnTo() || getPostAuthPath(data.user));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Hitilafu wakati wa kuingia");
      if (isNetworkError(e)) showNetworkErrorToast();
    } finally {
      setLoading(false);
    }
  }

  function handleNextStep() {
    setError("");
    if (registerStep === 1) {
      if (!isPhoneValid(phone) || !username || !dob) {
        setError("Tafadhali jaza sehemu zote na weka namba sahihi ya simu");
        return;
      }
      setRegisterStep(2);
    }
  }

  function handleBackStep() {
    setError("");
    setRegisterStep(1);
  }

  async function handleRegister() {
    setError("");

    if (!password || !confirmPassword) {
      setError("Weka password na hakikisha umeirudia");
      return;
    }

    if (password !== confirmPassword) {
      setError("Password hazilingani");
      return;
    }

    if (password.length < 4) {
      setError("Password inapaswa kuwa na angalau herufi 4");
      return;
    }

    setLoading(true);
    try {
      const data = await register({
        phone_number: phone,
        password,
        confirm_password: confirmPassword,
        username,
        date_of_birth: dob,
      });
      setSession(data.access, data.refresh, data.user);
      // Always redirect to onboarding for new registrations
      router.push(consumeReturnTo() || "/onboarding");
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "Hitilafu wakati wa kusajili";
      // If error is about username, go back to step 1
      if (errorMessage.toLowerCase().includes("username") || errorMessage.toLowerCase().includes("inatumika")) {
        setRegisterStep(1);
      }
      setError(errorMessage);
      if (isNetworkError(e)) showNetworkErrorToast();
    } finally {
      setLoading(false);
    }
  }

  // Full page loading state
  if (loading) {
    return (
      <div
        className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
        style={{
          background: "rgba(10, 22, 40, 0.88)",
          backdropFilter: "blur(10px)"
        }}
      >
        <FootballFieldLoader size={120} showText={false} />
        <motion.p
          role="status"
          className="mt-6 text-sm font-bold text-white"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        >
          {tab === "login" ? "Inaingia..." : "Inatengeneza akaunti..."}
        </motion.p>
      </div>
    );
  }

  return (
    <motion.div
      className="bashiri-auth-card bashiri-form-light rounded-3xl p-5 sm:p-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="mb-6 flex gap-1 rounded-2xl p-1" style={{ background: "var(--surface-2)" }} role="group" aria-label="Chagua kuingia au kujisajili">
        <button
          type="button"
          onClick={() => { setTab("login"); setError(""); }}
          aria-pressed={tab === "login"}
          className="min-h-11 flex-1 rounded-xl text-sm font-bold transition-colors"
          style={{ background: tab === "login" ? "var(--brand-blue-strong)" : "transparent", color: tab === "login" ? "var(--brand-on-primary)" : "var(--text-2)" }}
        >
          Ingia
        </button>
        <button
          type="button"
          onClick={() => { setTab("register"); setError(""); setRegisterStep(1); }}
          aria-pressed={tab === "register"}
          className="min-h-11 flex-1 rounded-xl text-sm font-bold transition-colors"
          style={{ background: tab === "register" ? "var(--brand-blue-strong)" : "transparent", color: tab === "register" ? "var(--brand-on-primary)" : "var(--text-2)" }}
        >
          Jisajili
        </button>
      </div>

      {tab === "login" && (
        <div className="space-y-4">
          <h1 className="text-xl font-black" style={{ color: "var(--text-1)" }}>Karibu Tena</h1>
          <PhoneInput label="Namba ya Simu" value={phone} onChange={setPhone} />
          <BashiriInput
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            showPasswordToggle
          />
          {error && <p role="alert" className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ color: "var(--status-danger)", background: "var(--status-danger-soft)" }}>{error}</p>}
          <BashiriButton className="w-full" size="lg" onClick={handleLogin}>
            Ingia →
          </BashiriButton>
          <button
            type="button"
            className="min-h-11 w-full text-center text-sm font-semibold underline underline-offset-4"
            style={{ color: "var(--brand-blue-strong)" }}
            onClick={() => router.push("/forgot-password")}
          >
            Umesahau Password?
          </button>
        </div>
      )}

      {tab === "register" && (
        <div className="space-y-4">
          <h1 className="text-xl font-black" style={{ color: "var(--text-1)" }}>Tengeneza Akaunti</h1>
          
          {/* Progress Indicator */}
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all"
                style={{
                  background: registerStep >= 1 ? "var(--brand-blue-strong)" : "var(--surface-3)",
                  color: registerStep >= 1 ? "var(--brand-on-primary)" : "var(--text-2)"
                }}
              >
                1
              </div>
              <div
                className="w-12 h-1 rounded-full transition-all"
                style={{ background: registerStep >= 2 ? "var(--brand-blue-strong)" : "var(--surface-3)" }}
              />
            </div>
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all"
              style={{
                background: registerStep >= 2 ? "var(--brand-blue-strong)" : "var(--surface-3)",
                color: registerStep >= 2 ? "var(--brand-on-primary)" : "var(--text-2)"
              }}
            >
              2
            </div>
          </div>

          {/* Step 1: Basic Info */}
          {registerStep === 1 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-4"
            >
                  <PhoneInput label="Namba ya Simu" value={phone} onChange={setPhone} />
              <BashiriInput label="Username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="mfano: lastmateru" />
              <BashiriDateInput label="Tarehe ya Kuzaliwa" value={dob} onChange={setDob} />
              {error && <p role="alert" className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ color: "var(--status-danger)", background: "var(--status-danger-soft)" }}>{error}</p>}
              <BashiriButton className="w-full" size="lg" onClick={handleNextStep}>
                Endelea →
              </BashiriButton>
            </motion.div>
          )}

          {/* Step 2: Password */}
          {registerStep === 2 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-4"
            >
              <BashiriInput
                label="Password (angalau herufi 4)"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                showPasswordToggle
              />
              <BashiriInput
                label="Rudia Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                showPasswordToggle
              />
              {error && <p role="alert" className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ color: "var(--status-danger)", background: "var(--status-danger-soft)" }}>{error}</p>}
              <BashiriButton className="w-full" size="lg" onClick={handleRegister}>
                Jisajili →
              </BashiriButton>
              <button
                type="button"
                className="min-h-11 w-full text-center text-sm font-semibold"
                style={{ color: "var(--text-2)" }}
                onClick={handleBackStep}
              >
                ← Rudi
              </button>
            </motion.div>
          )}
        </div>
      )}
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div role="status" className="min-h-[40vh] flex items-center justify-center text-white">Inapakia...</div>}>
      <LoginPageContent />
    </Suspense>
  );
}

