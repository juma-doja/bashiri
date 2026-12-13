"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle,
  CircleHelp,
  Share2,
  Target,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";

interface PredictionTutorialProps {
  onClose: () => void;
}

const CONFIDENCE_GUIDE = [
  ["80–100%", "Uhakika mkubwa sana"],
  ["65–79%", "Uhakika mzuri"],
  ["50–64%", "Wastani; angalia kwa makini"],
  ["Chini ya 50%", "Uhakika mdogo"],
];

export function PredictionTutorial({ onClose }: PredictionTutorialProps) {
  const [isClosing, setIsClosing] = useState(false);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    window.setTimeout(onClose, 600);
  }, [isClosing, onClose]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") handleClose();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [handleClose]);

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) handleClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="relative w-full max-w-2xl"
          style={{ perspective: "2000px" }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="prediction-tutorial-title"
            initial={{ rotateY: -90 }}
            animate={{ rotateY: isClosing ? -90 : 0 }}
            exit={{ rotateY: -90 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className="flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-3xl border-2 border-[#D4AF37] bg-[#F5EBDD] shadow-[0_24px_90px_rgba(0,0,0,0.55)] sm:max-h-[calc(100dvh-3rem)]"
            style={{ transformStyle: "preserve-3d", transformOrigin: "left center" }}
          >
            <div className="absolute bottom-0 left-0 top-0 z-10 w-1 rounded-l-3xl bg-gradient-to-b from-[#F4D36B] via-[#D4AF37] to-[#9E6D16]" />

            <header className="flex shrink-0 items-center justify-between border-b border-[#D4AF37]/45 bg-[#211A14] p-4 sm:p-5">
              <div className="flex min-w-0 items-center gap-3">
                <motion.div
                  initial={{ rotate: -180 }}
                  animate={{ rotate: 0 }}
                  transition={{ delay: 0.3, duration: 0.5, ease: "easeOut" }}
                >
                  <BookOpen size={24} className="text-[#E7BD4F]" />
                </motion.div>
                <div className="min-w-0">
                  <motion.h2
                    id="prediction-tutorial-title"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4, duration: 0.4 }}
                    className="truncate text-lg font-bold text-[#FFF8EC] sm:text-xl"
                  >
                    Mwongozo wa Bashiri
                  </motion.h2>
                  <p className="text-xs text-[#D8C7AD]">Jifunze prediction, matokeo na ligi</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Funga mwongozo"
                onClick={handleClose}
                className="ml-2 rounded-full p-2 text-[#E9D9BD] transition hover:bg-white/10 hover:text-white"
              >
                <X size={20} />
              </button>
            </header>

            <div
              className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-gradient-to-br from-[#F8F0E2] via-[#F2E6D1] to-[#EAD8B8] p-4 pr-3 [scrollbar-color:rgba(80,55,25,0.4)_transparent] [scrollbar-width:thin] sm:space-y-5 sm:p-6"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              <motion.section
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.4 }}
                className="rounded-2xl border border-[#D8C08A] bg-[#FFF9EF] p-4 shadow-[0_5px_18px_rgba(65,43,14,0.08)] sm:p-5"
              >
                <div className="mb-3 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#211A14] text-[#E7BD4F] shadow-[0_3px_10px_rgba(0,0,0,0.2)]"><Target size={19} /></span>
                  <h3 className="font-bold text-[#241D18]">1. AI inakadiria nini?</h3>
                </div>
                <p className="text-sm leading-relaxed text-[#4A3D33]">
                  Bashiri huchambua takwimu za timu na mechi zilizopita, kisha hulinganisha na bei za kampuni za ubashiri ili kukadiria kila matokeo yanayowezekana. Asilimia ni makadirio ya nafasi — si ahadi, si uhakika wa matokeo, wala si ushauri wa kuweka pesa.
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {CONFIDENCE_GUIDE.map(([range, label]) => (
                    <div key={range} className="flex items-center gap-2 rounded-xl border border-[#E2D2AC] bg-[#F4E8D0] px-3 py-2 text-xs text-[#4A3D33]">
                      <CheckCircle size={14} className="shrink-0 text-[var(--status-success)]" />
                      <span><strong className="text-[#211A14]">{range}</strong> · {label}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#655344]">
                  Confidence inaonyesha nguvu ya ishara ya modeli, si uwezekano wa kushinda kwa uhakika. Top Pick huonyesha chaguo linaloongoza kwa mechi; wakati mwingine hakuna ishara iliyo imara vya kutosha.
                </p>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.4 }}
                className="rounded-2xl border border-[#D8C08A] bg-[#FFF9EF] p-4 shadow-[0_5px_18px_rgba(65,43,14,0.08)] sm:p-5"
              >
                <div className="mb-3 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#211A14] text-[#E7BD4F] shadow-[0_3px_10px_rgba(0,0,0,0.2)]"><TrendingUp size={19} /></span>
                  <h3 className="font-bold text-[#241D18]">2. Markets na selections</h3>
                </div>
                <p className="text-sm leading-relaxed text-[#4A3D33]">
                  Market ni swali kuhusu mechi; selection ni jibu unalochagua. Sio kila market inapatikana kwa kila mechi—tumia zilizoonyeshwa kwenye app.
                </p>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#4A3D33]">
                  <li><strong className="text-[#211A14]">1X2:</strong> ushindi wa timu ya nyumbani (1), sare (X), au ushindi wa ugenini (2).</li>
                  <li><strong className="text-[#211A14]">Double Chance:</strong> unachagua matokeo mawili kati ya matatu.</li>
                  <li><strong className="text-[#211A14]">Over/Under:</strong> jumla ya magoli iwe juu au chini ya mstari ulioonyeshwa.</li>
                  <li><strong className="text-[#211A14]">BTTS:</strong> je, timu zote mbili zitafunga? Markets nyingine zinaweza kujumuisha magoli ya timu moja au score halisi.</li>
                </ul>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.4 }}
                className="rounded-2xl border border-[#D8C08A] bg-[#FFF9EF] p-4 shadow-[0_5px_18px_rgba(65,43,14,0.08)] sm:p-5"
              >
                <div className="mb-3 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#211A14] text-[#E7BD4F] shadow-[0_3px_10px_rgba(0,0,0,0.2)]"><Target size={19} /></span>
                  <h3 className="font-bold text-[#241D18]">3. Hifadhi na fuatilia</h3>
                </div>
                <p className="text-sm leading-relaxed text-[#4A3D33]">
                  Tumia alama ya bookmark kwenye mechi au market inapopatikana ili urudi kuiona. Mechi ikiisha, Bashiri hulinganisha pick na score ya mwisho; iliyosubiri bado haijatatuliwa, na mechi iliyofutwa au kuahirishwa inaweza kuhesabiwa void. Angalia takwimu za matokeo kwa kipindi na market husika—historia si dhamana ya matokeo yajayo.
                </p>
                <div className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[#655344]">
                  <BarChart3 size={15} className="mt-0.5 shrink-0 text-[#A67519]" />
                  <span>Accuracy huhesabiwa kwenye picks zilizopata matokeo; picks pending na void si ushindi wala kushindwa.</span>
                </div>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.4 }}
                className="rounded-2xl border border-[#D8C08A] bg-[#FFF9EF] p-4 shadow-[0_5px_18px_rgba(65,43,14,0.08)] sm:p-5"
              >
                <div className="mb-3 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#211A14] text-[#E7BD4F] shadow-[0_3px_10px_rgba(0,0,0,0.2)]"><Trophy size={19} /></span>
                  <h3 className="font-bold text-[#241D18]">4. Prediction Leagues</h3>
                </div>
                <p className="text-sm leading-relaxed text-[#4A3D33]">
                  Tengeneza ligi ya siku 7, 30 au 90, kisha shiriki invite link na marafiki. Kila mshiriki anaweza kuweka pick moja kwa mechi kabla ya kickoff. Pick sahihi hupata pointi 3; isiyo sahihi au void hupata 0. Jedwali husasishwa matokeo halisi yanapopatikana.
                </p>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6, duration: 0.4 }}
                className="rounded-2xl border border-[#D8C08A] bg-[#FFF9EF] p-4 shadow-[0_5px_18px_rgba(65,43,14,0.08)] sm:p-5"
              >
                <div className="mb-3 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#211A14] text-[#E7BD4F] shadow-[0_3px_10px_rgba(0,0,0,0.2)]"><Share2 size={19} /></span>
                  <h3 className="font-bold text-[#241D18]">5. Shiriki, jifunze, jadili</h3>
                </div>
                <p className="text-sm leading-relaxed text-[#4A3D33]">
                  Reels hukuwezesha kushiriki picha au video fupi za michezo na kuingiliana kupitia likes, comments na shares. Tumia maudhui haya kujadili mpira na kubadilishana mawazo; usichukulie post ya mtu kama uthibitisho wa matokeo.
                </p>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.4 }}
                className="rounded-2xl border border-[#D4AF37] bg-[#2A2118] p-4 shadow-[0_5px_18px_rgba(0,0,0,0.18)] sm:p-5"
              >
                <div className="mb-3 flex items-center gap-3">
                  <CircleHelp size={20} className="text-[#E7BD4F]" />
                  <h3 className="font-bold text-[#F0CC67]">Kumbuka kucheza kwa uwajibikaji</h3>
                </div>
                <ul className="space-y-2 text-sm leading-relaxed text-[#F0E4D1]">
                  <li>• Utabiri ni makadirio tu; hakuna matokeo yanayohakikishwa.</li>
                  <li>• Tumia Bashiri kwa taarifa na burudani—si ushauri wa kifedha au kamari.</li>
                  <li>• Usikimbilie kufidia hasara, na usihatarishe pesa usizoweza kumudu kupoteza.</li>
                  <li>• Unaweza kujifunza na kushiriki kwenye ligi bila kuweka pesa.</li>
                </ul>
              </motion.section>
            </div>

            <footer className="shrink-0 border-t border-[#D4AF37]/45 bg-[#211A14] p-4 sm:p-5">
              <button
                type="button"
                onClick={handleClose}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F2C64D] via-[#D4AF37] to-[#B27C1D] font-bold text-[#211A14] shadow-[0_5px_16px_rgba(212,175,55,0.28)] transition hover:brightness-105"
              >
                Nimeelewa, endelea <Activity size={17} />
              </button>
            </footer>
          </motion.section>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
