"use client";
import { X, Info, TrendingUp, AlertTriangle, CheckCircle } from "lucide-react";

interface ConfidenceEducationProps {
  onClose: () => void;
}

export function ConfidenceEducation({ onClose }: ConfidenceEducationProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-[var(--surface-1)] rounded-3xl max-w-md w-full max-h-[90vh] overflow-y-auto border border-[var(--border-1)]">
        {/* Header */}
        <div className="sticky top-0 bg-[var(--surface-1)] border-b border-[var(--border-1)] p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Info size={24} className="text-[var(--brand-primary)]" />
            <h2 className="text-xl font-semibold text-[var(--brand-blue-strong)]">Probability ya model</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-[var(--surface-2)]">
            <X size={20} className="text-[var(--text-2)]" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5">
          {/* What is a model probability estimate */}
          <div className="bg-[var(--surface-1)] rounded-2xl p-5">
            <h3 className="text-base font-semibold text-[var(--brand-blue-strong)] mb-3">Asilimia hii ina maana gani?</h3>
            <p className="text-sm text-[var(--text-2)] leading-relaxed">
              Ni probability inayokadiriwa na model kwamba chaguo hilo litatokea. Model haija-calibrate kikamilifu; asilimia si uhakika wa matokeo, odds za malipo, wala kipimo cha faida.
            </p>
          </div>

          {/* Confidence Levels */}
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-[var(--brand-blue-strong)]">Viwango vya makadirio</h3>
            
            <div className="flex items-start gap-3 bg-[var(--brand-accent)]/25 rounded-xl p-4 border border-[var(--brand-accent)]/40">
              <span className="text-2xl mt-0.5">🔥</span>
              <div>
                <p className="text-base font-semibold text-[var(--brand-gold-text)]">80%+ Probability iliyokadiriwa</p>
                <p className="text-sm text-[var(--text-2)]">Makadirio ya juu; hayamaanishi pick salama au yenye faida.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-[var(--success)]/25 rounded-xl p-4 border border-[var(--success)]/40">
              <span className="text-2xl mt-0.5">✅</span>
              <div>
                <p className="text-base font-semibold text-[var(--success)]">65-80% Probability iliyokadiriwa</p>
                <p className="text-sm text-[var(--text-2)]">Uwezekano wa chini kuliko kundi la juu.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-[var(--warning)]/25 rounded-xl p-4 border border-[var(--warning)]/40">
              <span className="text-2xl mt-0.5">⚠️</span>
              <div>
                <p className="text-base font-semibold text-[var(--warning)]">50-65% Probability iliyokadiriwa</p>
                <p className="text-sm text-[var(--text-2)]">Matokeo mengine bado yana uwezekano mkubwa.</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-[var(--danger)]/25 rounded-xl p-4 border border-[var(--danger)]/40">
              <span className="text-2xl mt-0.5">🔴</span>
              <div>
                <p className="text-base font-semibold text-[var(--danger)]">0-50% Probability iliyokadiriwa</p>
                <p className="text-sm text-[var(--text-2)]">Chaguo hilo lina makadirio ya chini.</p>
              </div>
            </div>
          </div>

          {/* Important Note */}
          <div className="bg-[var(--brand-primary)]/25 rounded-2xl p-5 border border-[var(--brand-primary)]/40">
            <h3 className="text-base font-semibold text-[var(--brand-primary)] mb-3">Kumbuka</h3>
            <ul className="text-sm text-[var(--text-2)] space-y-2 leading-relaxed">
              <li>• Hakuna prediction ya 100% katika michezo</li>
              <li>• Hata prediction yenye uhakika 70% inaweza kushindwa</li>
              <li>• Probability kubwa peke yake haionyeshi thamani dhidi ya bei ya odds</li>
              <li>• Tumia makadirio kama taarifa, si uhakikisho wa matokeo au faida</li>
            </ul>
          </div>

          {/* AI Performance */}
          <div className="bg-[var(--surface-1)] rounded-2xl p-5">
            <h3 className="text-base font-semibold text-[var(--brand-blue-strong)] mb-3">Performance ya AI</h3>
            <p className="text-sm text-[var(--text-2)] leading-relaxed mb-3">
              Tunafuatilia accuracy ya AI kila siku. Unaweza kuona history ya performance kwenye profile yako.
            </p>
            <div className="flex items-center gap-2 text-sm">
              <span className="text-[var(--text-3)]">Accuracy ya wiki:</span>
              <span className="font-semibold text-[var(--success)]">72.5%</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-[var(--surface-1)] border-t border-[var(--border-1)] p-5">
          <button
            onClick={onClose}
            className="w-full py-4 rounded-xl bg-gradient-to-r from-[var(--brand-blue-strong)] to-[var(--brand-blue)] text-[var(--brand-on-primary)] font-semibold text-base"
          >
            Nimeelewa
          </button>
        </div>
      </div>
    </div>
  );
}
