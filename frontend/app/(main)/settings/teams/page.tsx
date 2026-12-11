"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getLeagues, getTeams, getFavoriteTeams, setFavoriteTeams } from "@/lib/api/settings";
import { League, Team } from "@/lib/api/predictions";
import { BashiriButton } from "@/components/ui/Button";
import { CardSkeleton } from "@/components/ui/Skeleton";
import { ArrowLeft, Check } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";

export default function FavoriteTeamsPage() {
  const router = useRouter();
  const { requireAuth } = useRequireAuth();
  const [leagues, setLeagues] = useState<League[]>([]);
  const [teamsByLeague, setTeamsByLeague] = useState<Record<string, Team[]>>({});
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!requireAuth("Weka timu unazopenda — jisajili kwa dakika chache!")) {
      router.push("/home");
      return;
    }
    async function load() {
      const [leaguesData, favData] = await Promise.all([getLeagues(), getFavoriteTeams()]);
      if (favData) {
        setLeagues(leaguesData);
        setSelected(new Set(favData.team_ids));

        const teamsMap: Record<string, Team[]> = {};
        for (const league of leaguesData) {
          teamsMap[league.poisson_key] = await getTeams(league.poisson_key);
        }
        setTeamsByLeague(teamsMap);
      }
      setLoading(false);
    }
    load();
  }, [requireAuth, router]);

  function toggle(teamId: number) {
    setSaved(false);
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(teamId) ? next.delete(teamId) : next.add(teamId);
      return next;
    });
  }

  async function handleSave() {
    setSaving(true);
    await setFavoriteTeams(Array.from(selected));
    setSaving(false);
    setSaved(true);
  }

  return (
    <div className="min-h-screen bg-[var(--surface-0)] px-4 pb-32 pt-safe text-[var(--text-1)] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl pb-20">
        <div className="flex items-center gap-3 pb-4 pt-10" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
          <button onClick={() => router.back()} aria-label="Rudi nyuma" className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border-1)] bg-[var(--surface-1)] transition hover:bg-[var(--surface-1)]">
            <ArrowLeft size={20} className="text-[var(--text-2)]" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-[var(--brand-blue-strong)]">Timu Ninazopenda</h1>
            <p className="text-sm text-[var(--text-3)]">Chagua timu zako zinazokupenda</p>
          </div>
        </div>

        <div className="space-y-5">
          {loading ? (
            [1, 2, 3].map((i) => <CardSkeleton key={i} />)
          ) : (
            leagues.map((league) => (
              <div key={league.id} className="rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 sm:p-5 shadow-[var(--card-shadow)]">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--text-2)]">
                    {league.name}
                  </p>
                  <span className="rounded-full border border-[var(--border-1)] bg-[var(--surface-1)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-3)]">
                    {(teamsByLeague[league.poisson_key] || []).length} teams
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {(teamsByLeague[league.poisson_key] || []).map((team) => {
                    const isSelected = selected.has(team.id);
                    return (
                      <button
                        key={team.id}
                        onClick={() => toggle(team.id)}
                        className={`flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border p-3 text-left transition-all ${
                          isSelected
                            ? 'border-[var(--status-success)]/50 bg-[var(--status-success-soft)] shadow-[0_0_0_1px_var(--status-success)]'
                            : 'border-[var(--border-1)] bg-[var(--surface-1)] hover:border-[var(--border-1)] hover:bg-[var(--surface-1)]'
                        }`}
                      >
                        <span className="flex-1 truncate text-xs font-bold text-[var(--text-1)]">{team.name}</span>
                        {isSelected && <Check size={14} className="text-[var(--status-success)]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-20 px-4 pb-safe pb-4 pt-3" style={{ background: "linear-gradient(180deg, transparent, var(--background) 30%)" }}>
        <div className="mx-auto max-w-5xl">
          <BashiriButton className="w-full" size="lg" loading={saving} onClick={handleSave}>
            {saved ? "Imehifadhiwa ✓" : "Hifadhi"}
          </BashiriButton>
        </div>
      </div>
    </div>
  );
}
