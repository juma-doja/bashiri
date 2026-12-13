/**
 * components/profile/MarketMasteryHeatmap.tsx
 *
 * Market mastery heatmap visualization
 * Shows user's performance across different prediction markets
 */

import { motion } from 'framer-motion';

interface MarketData {
  key: string;
  market: string;
  accuracy: number | null;
  predictions: number;
}

interface MarketMasteryHeatmapProps {
  data: MarketData[];
}

export const MarketMasteryHeatmap: React.FC<MarketMasteryHeatmapProps> = ({ data }) => {
  const getHeatColor = (accuracy: number) => {
    if (accuracy >= 80) return 'from-[#F2A52F] to-[#E38E2C]'; // Elite: amber + charcoal text
    if (accuracy >= 70) return 'from-[#15803D] to-[#166534]'; // Great: solid green, white text
    if (accuracy >= 60) return 'from-[#1D4ED8] to-[#1C1712]'; // Good: solid blue, white text
    if (accuracy >= 50) return 'from-[#C2410C] to-[#9A3412]'; // Medium: solid orange, white text
    return 'from-[#B91C1C] to-[#991B1B]'; // Low: solid red, white text
  };

  const getIntensity = (accuracy: number) => {
    return Math.min(accuracy / 100, 1);
  };

  const getTextColor = (accuracy: number) => {
    // Use darker text for gold to improve readability
    if (accuracy >= 80) return 'text-[var(--brand-charcoal)]'; // Charcoal on yellow
    return 'text-white'; // White text for other colors
  };

  return (
    <div className="w-full">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {data.map((item, index) => (
          <motion.div
            key={item.key}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ scale: 1.05, zIndex: 10 }}
            className="relative group"
          >
            <div
              className={`rounded-xl p-3 transition-all duration-300 sm:p-4 ${item.accuracy === null ? 'bg-[var(--surface-2)] border border-[var(--border-1)]' : `shadow-[var(--shadow-surface)] bg-gradient-to-br ${getHeatColor(item.accuracy)}`}`}
              style={{
                opacity: item.accuracy === null ? 1 : 0.3 + (getIntensity(item.accuracy) * 0.7),
              }}
            >
              <div className="relative z-10">
                <p className={`mb-1 break-words text-[11px] font-bold sm:text-xs ${item.accuracy === null ? 'text-[var(--text-2)]' : getTextColor(item.accuracy)}`}>{item.market}</p>
                <p className={`text-xl font-black sm:text-2xl ${item.accuracy === null ? 'text-[var(--text-3)]' : getTextColor(item.accuracy)}`}>{item.accuracy === null ? "—" : `${item.accuracy.toFixed(1)}%`}</p>
                <p className={`text-[10px] mt-1 opacity-90 ${item.accuracy === null ? "text-[var(--text-3)]" : getTextColor(item.accuracy)}`}>
                  {item.predictions} {item.predictions === 1 ? "pick" : "picks"}
                </p>
              </div>
              
              {/* Glow effect on hover */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-500" />
            </div>
            
            {/* Tooltip */}
            <div className="absolute -top-10 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
              <div className="px-3 py-2 rounded-lg bg-black/90 backdrop-blur-sm border border-[var(--border-1)]">
                <p className="text-xs font-bold text-white">{item.accuracy === null ? "No data" : `${item.accuracy.toFixed(1)}% Accuracy`}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      
      {/* Legend */}
      <div className="flex items-center justify-between mt-4 px-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#B91C1C] to-[#991B1B]" />
          <span className="text-[10px] text-[var(--text-3)]">Low</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#C2410C] to-[#9A3412]" />
          <span className="text-[10px] text-[var(--text-3)]">Medium</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#1C1712]" />
          <span className="text-[10px] text-[var(--text-3)]">Good</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#15803D] to-[#166534]" />
          <span className="text-[10px] text-[var(--text-3)]">Great</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#F2A52F] to-[#E38E2C]" />
          <span className="text-[10px] text-[var(--text-3)]">Elite</span>
        </div>
      </div>
    </div>
  );
};
