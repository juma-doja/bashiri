"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export interface BrandSelectOption {
  value: string;
  label: string;
}

interface BrandSelectProps {
  label: string;
  value: string;
  options: BrandSelectOption[];
  onChange: (value: string) => void;
  compact?: boolean;
}

export function BrandSelect({ label, value, options, onChange, compact = false }: BrandSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  const focusOption = (index: number) => {
    if (options.length === 0) return;
    const nextIndex = (index + options.length) % options.length;
    setIsOpen(true);
    requestAnimationFrame(() => optionRefs.current[nextIndex]?.focus());
  };

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const selectedOption = options[selectedIndex];

  return (
    <div
      ref={rootRef}
      className={compact ? "relative w-auto min-w-[4.75rem] shrink-0" : "relative w-full"}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setIsOpen(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            focusOption(selectedIndex + (event.key === "ArrowUp" ? -1 : 0));
          }
        }}
        className={`flex w-full items-center justify-between border border-[var(--border-2)] bg-[var(--surface-1)] text-left font-semibold text-[var(--text-1)] shadow-[var(--shadow-surface)] transition-colors hover:border-[var(--border-gold)] focus-visible:border-[var(--brand-orange)] focus-visible:outline-none ${
          compact ? "min-h-10 gap-1.5 rounded-lg px-3 text-sm tabular-nums" : "min-h-[52px] rounded-xl px-4 text-sm"
        }`}
      >
        <span className={compact ? "whitespace-nowrap" : "truncate"}>{selectedOption?.label ?? value}</span>
        <ChevronDown size={compact ? 16 : 18} className={`${compact ? "ml-1" : "ml-3"} shrink-0 text-[var(--text-3)] transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      {isOpen && options.length > 0 && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-64 overflow-y-auto rounded-xl border border-[var(--border-gold)] bg-[var(--surface-1)] p-1 shadow-[var(--shadow-surface)]"
        >
          {options.map((option, index) => {
            const isSelected = value === option.value;
            return (
              <button
                key={option.value}
                ref={(element) => { optionRefs.current[index] = element; }}
                type="button"
                role="option"
                aria-selected={isSelected}
                tabIndex={-1}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                  triggerRef.current?.focus();
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    focusOption(index + 1);
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    focusOption(index - 1);
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    focusOption(0);
                  } else if (event.key === "End") {
                    event.preventDefault();
                    focusOption(options.length - 1);
                  }
                }}
                className={`min-h-11 w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--brand-orange)] ${
                  isSelected
                    ? "bg-[var(--brand-orange)] text-[var(--brand-on-primary)]"
                    : "text-[var(--text-2)] hover:bg-[var(--surface-2)]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
