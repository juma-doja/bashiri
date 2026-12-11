"use client";
import { useState, useEffect, forwardRef, InputHTMLAttributes } from "react";
import { clsx } from "clsx";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  label?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
}

// Local 9-digit part of a Tanzanian number (strips +255 / 255 / leading 0).
const getLocalPhoneDigits = (num: string) => {
  let cleaned = num.replace(/\D/g, "");
  if (cleaned.startsWith("255")) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.slice(1);
  }
  return cleaned.slice(0, 9);
};

// Format phone number for backend (+255xxxxxxxxx)
const formatBackend = (num: string) => `+255${getLocalPhoneDigits(num)}`;

const validatePhone = (num: string) => getLocalPhoneDigits(num).length === 9;

export const PhoneInput = forwardRef<HTMLInputElement, Props>(
  ({ label, error, className, value, onChange, ...rest }, ref) => {
    const [displayValue, setDisplayValue] = useState("");
    const [isValid, setIsValid] = useState<boolean | null>(null);

    useEffect(() => {
      const digits = getLocalPhoneDigits(value || "");
      setDisplayValue(digits);
      setIsValid(digits ? validatePhone(digits) : null);
    }, [value]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputValue = e.target.value;
      const truncated = getLocalPhoneDigits(inputValue);
      setDisplayValue(truncated);

      const backendValue = formatBackend(truncated);
      onChange(backendValue);
      setIsValid(truncated ? validatePhone(truncated) : null);
    };

    return (
      <div className="w-full">
        {label && (
          <label className="text-xs mb-1.5 block font-medium" style={{ color: "var(--field-label, rgba(255,255,255,0.5))" }}>
            {label}
          </label>
        )}
        <div className="relative">
          <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none z-10">
            <span className="text-lg">🇹🇿</span>
            <span className="font-semibold text-base text-[var(--field-text,#fff)]">+255</span>
            <span className="font-light text-[var(--field-hint,rgba(255,255,255,0.4))]">|</span>
          </div>
          <input
            ref={ref}
            value={displayValue}
            onChange={handleChange}
            placeholder="650745642"
            inputMode="numeric"
            autoComplete="tel-national"
            className={clsx(
              "w-full rounded-2xl pl-24 pr-12 py-3.5 text-base border outline-none relative z-0 text-[var(--field-text,#fff)] bg-[var(--field-bg,rgba(255,255,255,0.1))] focus:ring-2 focus:ring-[var(--field-focus,rgba(212,175,55,0.35))]",
              error ? "border-[var(--field-border-error,#f18f75)]" : "border-[var(--field-border,#D4AF37)]",
              className
            )}
            style={{ backdropFilter: "blur(20px)", boxShadow: "var(--field-glow, 0 0 20px rgba(212,175,55,0.12))" }}
            {...rest}
          />
          {isValid !== null && (
            <div className="absolute right-4 top-1/2 -translate-y-1/2">
              {isValid ? (
                <span className="text-lg text-[var(--field-valid,#D4AF37)]" aria-hidden="true">✓</span>
              ) : (
                <span className="text-lg font-bold text-[var(--field-invalid,#f87171)]" aria-hidden="true">✕</span>
              )}
            </div>
          )}
        </div>
        {error && <p role="alert" className="text-xs mt-1 text-[var(--field-invalid,#f18f75)]">{error}</p>}
        {!error && isValid === false && displayValue && (
          <p className="text-xs mt-1 text-[var(--field-invalid,#f87171)]">Namba si sahihi: inahitaji tarakimu 9</p>
        )}
        {!error && isValid === true && (
          <p className="text-xs mt-1 text-[var(--field-valid,#D4AF37)]">✓ Namba iko sahihi</p>
        )}
        <p className="text-xs mt-1" style={{ color: "var(--field-hint, rgba(255,255,255,0.3))" }}>
          Andika namba bila kuanza na 0 au +255. Mfano: 650745642
        </p>
      </div>
    );
  }
);

PhoneInput.displayName = "PhoneInput";
