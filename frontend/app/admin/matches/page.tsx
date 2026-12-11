"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getMatches, updateMatch } from "@/lib/api/admin";
import { ArrowLeft } from "lucide-react";

const STATUS_META: Record<string, { label: string; bg: string; fg: string }> = {
  SCHEDULED: { label: "Inakuja", bg: "var(--brand-blue-soft)", fg: "var(--brand-blue-strong)" },
  LIVE: { label: "Live sasa", bg: "#DC2626", fg: "#FFFFFF" },
  FINISHED: { label: "Imekwisha", bg: "var(--surface-3)", fg: "var(--text-1)" },
  POSTPONED: { label: "Imeahirishwa", bg: "var(--status-warning-soft)", fg: "var(--status-warning)" },
  CANCELLED: { label: "Imefutwa", bg: "var(--status-danger-soft)", fg: "var(--status-danger)" },
};

function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_META[status] ?? { label: status, bg: "var(--surface-3)", fg: "var(--text-1)" };
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: meta.bg, color: meta.fg }}>
      {meta.label}
    </span>
  );
}

function BigMatchSwitch({ on, onToggle, compact = false }: { on: boolean; onToggle: () => void; compact?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Big Match"
      onClick={onToggle}
      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition ${compact ? "" : "w-full"} ${on ? "border-[#B45309] bg-[var(--status-warning-soft)]" : "border-[var(--border-2)] bg-white/70 hover:bg-white"}`}
    >
      <span className="flex items-center gap-2 text-xs font-bold text-[var(--text-1)]">
        <span aria-hidden>{on ? "⭐" : "☆"}</span>
        {compact ? (on ? "Big Match" : "Weka Big Match") : "Big Match"}
        {!compact && <span className="font-semibold text-[var(--text-2)]">{on ? "· inaonekana kwa users" : "· haijawekwa"}</span>}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-[#15803D]" : "bg-[#9CA3AF]"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export default function AdminMatchesPage() {
  const router = useRouter();
  const [matches, setMatches] = useState<any[]>([]);
  const [allMatches, setAllMatches] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [leagueFilter, setLeagueFilter] = useState("");

  useEffect(() => {
    getMatches({ status: statusFilter || undefined, league: leagueFilter || undefined }).then((data) => setMatches(data as unknown as any[]));
  }, [statusFilter, leagueFilter]);

  useEffect(() => {
    getMatches().then((data) => setAllMatches(data as unknown as any[]));
  }, []);

  const uniqueLeagues = Array.from(new Set(allMatches.map((m) => m.league_name))).filter(Boolean);

  async function toggleBigMatch(id: number, current: boolean) {
    await updateMatch(id, { is_big_match: !current } as any);
    setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, is_big_match: !current } : m)));
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} aria-label="Rudi nyuma">
          <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
        </button>
        <h1 className="text-2xl font-black text-[var(--text-1)]">Mechi</h1>
      </div>
      <div className="flex gap-2 mb-4 flex-wrap">
        {["", "SCHEDULED", "LIVE", "FINISHED"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className="px-3 py-1.5 rounded-full text-xs font-bold"
            style={{ background: statusFilter === s ? "var(--brand-blue-strong)" : "var(--surface-2)", color: statusFilter === s ? "var(--brand-on-primary)" : "var(--text-3)" }}
          >
            {s ? STATUS_META[s]?.label ?? s : "Zote"}
          </button>
        ))}
      </div>
      <div className="flex gap-2 mb-4 flex-wrap">
        <button
          onClick={() => setLeagueFilter("")}
          className="px-3 py-1.5 rounded-full text-xs font-bold"
          style={{ background: leagueFilter === "" ? "var(--brand-blue-strong)" : "var(--surface-2)", color: leagueFilter === "" ? "var(--brand-on-primary)" : "var(--text-3)" }}
        >
          Ligi Zote
        </button>
        {uniqueLeagues.map((league) => (
          <button
            key={league}
            onClick={() => setLeagueFilter(league)}
            className="px-3 py-1.5 rounded-full text-xs font-bold"
            style={{ background: leagueFilter === league ? "var(--brand-blue-strong)" : "var(--surface-2)", color: leagueFilter === league ? "var(--brand-on-primary)" : "var(--text-3)" }}
          >
            {league}
          </button>
        ))}
      </div>

      {/* Mobile Card Layout */}
      <div className="md:hidden space-y-3">
        {matches.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl p-4"
            style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}
          >
            <p className="text-[var(--text-1)] font-bold mb-2">{m.home_team_name} vs {m.away_team_name}</p>
            <div className="grid grid-cols-2 gap-2 text-xs mb-3">
              <div>
                <p style={{ color: "var(--text-3)" }}>Ligi</p>
                <p className="font-semibold" style={{ color: "var(--brand-blue-strong)" }}>{m.league_name}</p>
              </div>
              <div>
                <p style={{ color: "var(--text-3)" }}>Status</p>
                <StatusBadge status={m.status} />
              </div>
            </div>
            <BigMatchSwitch on={m.is_big_match} onToggle={() => toggleBigMatch(m.id, m.is_big_match)} />
          </div>
        ))}
      </div>

      {/* Desktop Table Layout */}
      <div className="hidden md:block rounded-2xl overflow-hidden" style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: "var(--surface-1)" }}>
              <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Mechi</th>
              <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Ligi</th>
              <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Status</th>
              <th className="text-left px-4 py-3 font-bold" style={{ color: "var(--text-3)" }}>Big Match</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((m) => (
              <tr key={m.id} style={{ borderTop: "1px solid var(--border-1)" }}>
                <td className="px-4 py-3 text-[var(--text-1)] font-bold">{m.home_team_name} vs {m.away_team_name}</td>
                <td className="px-4 py-3" style={{ color: "var(--text-2)" }}>{m.league_name}</td>
                <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                <td className="px-4 py-3">
                  <BigMatchSwitch compact on={m.is_big_match} onToggle={() => toggleBigMatch(m.id, m.is_big_match)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
