"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSavedMarkets, generateSavedMarketsPDF, unsaveMarket, toggleSavedMarketPublic } from "@/lib/api/predictions";
import { Spinner } from "@/components/ui/Spinner";
import { Bookmark, Download, CheckCircle, Trash2, Share2, Copy, MessageCircle, Send, ArrowLeft, Globe, Eye, EyeOff } from "lucide-react";
import { AlertModal } from "@/components/ui/AlertModal";
import { useAuthStore } from "@/stores/auth.store";

interface SavedMarket {
  id: number;
  match: {
    id: number;
    home_team: { name: string };
    away_team: { name: string };
    kickoff_at: string;
    league: { name: string };
  };
  market_key: string;
  created_at: string;
  ai_pick?: string;
  ai_confidence?: number;
  is_public?: boolean;
}

export default function SavedMarketsPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [savedMarkets, setSavedMarkets] = useState<SavedMarket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [activeTab, setActiveTab] = useState("all");
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showPDFPreview, setShowPDFPreview] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [marketToDelete, setMarketToDelete] = useState<{ id: number; matchId: number; marketKey: string } | null>(null);
  const [alertModal, setAlertModal] = useState<{ isOpen: boolean; title: string; message: string; variant: "success" | "error" | "warning" | "info" }>({
    isOpen: false,
    title: "",
    message: "",
    variant: "info"
  });
  const [selectedMarkets, setSelectedMarkets] = useState<Set<number>>(new Set());
  const [showMultiDeleteModal, setShowMultiDeleteModal] = useState(false);
  const [isSelectMode, setIsSelectMode] = useState(false);

  // Convert market key to readable label
  const getMarketLabel = (key: string) => {
    const labels: Record<string, string> = {
      // Full Match Markets
      "1X2": "Matokeo ya Mechi",
      "DOUBLE_CHANCE": "Double Chance",
      "DRAW_NO_BET": "Draw No Bet",
      "BTTS": "Timu Zote Kufunga (BTTS)",
      "OVER_UNDER_1_5": "Over/Under 1.5",
      "OVER_UNDER_2_5": "Over/Under 2.5",
      // Home Team Goals
      "HOME_GOALS_OVER_0_5": "Home Over/Under 0.5",
      "HOME_GOALS_OVER_1_5": "Home Over/Under 1.5",
      "HOME_GOALS_OVER_2_5": "Home Over/Under 2.5",
      // Away Team Goals
      "AWAY_GOALS_OVER_0_5": "Away Over/Under 0.5",
      "AWAY_GOALS_OVER_1_5": "Away Over/Under 1.5",
      "AWAY_GOALS_OVER_2_5": "Away Over/Under 2.5",
      // Correct Score
      "CORRECT_SCORE": "Correct Score",
    };
    return labels[key] || key;
  };

  const loadSavedMarkets = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const markets = await getSavedMarkets();
      setSavedMarkets(markets || []);
    } catch (error) {
      console.error("Failed to load saved markets:", error);
      setLoadError(error instanceof Error ? error.message : "Imeshindikana kupakia saved markets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadTimeout = window.setTimeout(() => { void loadSavedMarkets(); }, 0);
    return () => window.clearTimeout(loadTimeout);
  }, [loadSavedMarkets, retryKey]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-5" style={{ background: "var(--surface-1)" }}>
        <div className="text-center">
          <Bookmark size={48} style={{ color: "var(--brand-gold-text)", opacity: 0.5 }} className="mx-auto mb-4" />
          <h2 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">Tafadhali Jiunge Ndogo</h2>
          <p className="text-sm text-[var(--text-3)] mb-6">Unahitaji kuwa na akaunti ili kuona saved markets zako.</p>
          <button type="button" onClick={() => router.push('/login')} className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition">
            Ingia / Jisajili
          </button>
        </div>
      </div>
    );
  }

  async function handleGeneratePDF() {
    if (currentMarkets.length === 0) return;
    
    setGeneratingPDF(true);
    try {
      const blob = await generateSavedMarketsPDF(activeTab) as unknown as Blob;
      
      // Create URL for preview
      const url = window.URL.createObjectURL(blob);
      setPdfUrl(url);
      setShowPDFPreview(true);
      
    } catch (error) {
      console.error("Failed to generate PDF:", error);
      setAlertModal({
        isOpen: true,
        title: "Imeshindwa",
        message: "Failed to generate PDF. Please try again.",
        variant: "error"
      });
    } finally {
      setGeneratingPDF(false);
    }
  }

  function handleDownloadPDF() {
    if (!pdfUrl) return;
    
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = `bashiri_saved_markets_${activeTab.replace('_', '-')}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    setShowSuccessModal(true);
  }

  function handleOpenPDFInNewTab() {
    if (!pdfUrl) return;
    window.open(pdfUrl, '_blank');
  }

  // Detect mobile device
  const isMobile = typeof window !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  async function handleShare() {
    if (!pdfUrl) {
      // Generate PDF first if not already generated
      await handleGeneratePDF();
      return;
    }
    
    // Convert blob URL to File for sharing
    try {
      const response = await fetch(pdfUrl);
      const blob = await response.blob();
      const file = new File([blob], `bashiri_saved_markets_${activeTab.replace('_', '-')}.pdf`, { type: 'application/pdf' });
      
      // Try to share the file using Web Share API
      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Bashiri Saved Markets',
          text: `Angalia saved markets zangu za football kwenye Bashiri`
        });
      } else {
        // Fallback: show share modal with link
        const url = `${window.location.origin}/saved-markets?tab=${activeTab}`;
        setShareUrl(url);
        setShowShareModal(true);
      }
    } catch (error) {
      console.error('Failed to share PDF:', error);
      // Fallback to link sharing
      const url = `${window.location.origin}/saved-markets?tab=${activeTab}`;
      setShareUrl(url);
      setShowShareModal(true);
    }
  }

  function handleCopyLink() {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setAlertModal({
      isOpen: true,
      title: "Imekopiwaa!",
      message: "Link imekopiwaa kwenye clipboard.",
      variant: "success"
    });
    setShowShareModal(false);
  }

  function handleShareWhatsApp() {
    if (!shareUrl) return;
    const text = `Angalia saved markets zangu za football kwenye Bashiri: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  function handleShareTelegram() {
    if (!shareUrl) return;
    const text = `Angalia saved markets zangu za football kwenye Bashiri: ${shareUrl}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(text)}`, '_blank');
  }

  async function handleDelete(marketId: number, matchId: number, marketKey: string) {
    setMarketToDelete({ id: marketId, matchId, marketKey });
    setShowDeleteModal(true);
  }

  async function confirmDelete() {
    if (!marketToDelete) return;
    
    setDeletingId(marketToDelete.id);
    setShowDeleteModal(false);
    try {
      await unsaveMarket(marketToDelete.matchId, marketToDelete.marketKey);
      setSavedMarkets(prev => prev.filter(m => m.id !== marketToDelete.id));
    } catch (error) {
      console.error("Failed to delete market:", error);
      setAlertModal({
        isOpen: true,
        title: "Imeshindwa",
        message: "Failed to delete market. Please try again.",
        variant: "error"
      });
    } finally {
      setDeletingId(null);
      setMarketToDelete(null);
    }
  }

  function toggleSelectMode() {
    setIsSelectMode(!isSelectMode);
    setSelectedMarkets(new Set());
  }

  function toggleMarketSelection(marketId: number) {
    setSelectedMarkets(prev => {
      const next = new Set(prev);
      if (next.has(marketId)) {
        next.delete(marketId);
      } else {
        next.add(marketId);
      }
      return next;
    });
  }

  function selectAllMarkets() {
    const allIds = currentMarkets.map(m => m.id);
    setSelectedMarkets(new Set(allIds));
  }

  function deselectAllMarkets() {
    setSelectedMarkets(new Set());
  }

  async function confirmMultiDelete() {
    if (selectedMarkets.size === 0) return;
    
    setShowMultiDeleteModal(false);
    setDeletingId(-1); // Use -1 to indicate bulk operation
    
    try {
      // Delete all selected markets
      const deletePromises = Array.from(selectedMarkets).map(async (marketId) => {
        const market = savedMarkets.find(m => m.id === marketId);
        if (market) {
          await unsaveMarket(market.match.id, market.market_key);
        }
      });
      
      await Promise.all(deletePromises);
      
      // Update local state
      setSavedMarkets(prev => prev.filter(m => !selectedMarkets.has(m.id)));
      setSelectedMarkets(new Set());
      setIsSelectMode(false);
      
      setAlertModal({
        isOpen: true,
        title: "Imefanikiwa!",
        message: `${selectedMarkets.size} masoko yamefutwa kikamilifu.`,
        variant: "success"
      });
    } catch (error) {
      console.error("Failed to delete markets:", error);
      setAlertModal({
        isOpen: true,
        title: "Imeshindwa",
        message: "Failed to delete markets. Please try again.",
        variant: "error"
      });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleTogglePublic(marketId: number) {
    try {
      const updatedMarket = await toggleSavedMarketPublic(marketId);
      setSavedMarkets(prev => prev.map(m => m.id === marketId ? { ...m, is_public: updatedMarket.is_public } : m));
      
      setAlertModal({
        isOpen: true,
        title: updatedMarket.is_public ? "Imekuwa Public!" : "Imekuwa Private!",
        message: updatedMarket.is_public 
          ? "Saved market sasa inaweza kuonekana na watumiaji wengine." 
          : "Saved market sasa ni private na haionekani na wengine.",
        variant: "success"
      });
    } catch (error) {
      console.error("Failed to toggle public status:", error);
      setAlertModal({
        isOpen: true,
        title: "Imeshindwa",
        message: "Failed to change public status. Please try again.",
        variant: "error"
      });
    }
  }

  // Group markets by type based on actual market keys from backend
  const marketGroups = {
    all: savedMarkets,
    over_under: savedMarkets.filter(m => 
      m.market_key.includes('OVER_UNDER')
    ),
    match_result: savedMarkets.filter(m => 
      ['1X2', 'DOUBLE_CHANCE', 'DRAW_NO_BET'].includes(m.market_key)
    ),
    btts: savedMarkets.filter(m => 
      m.market_key === 'BTTS'
    ),
  };

  const tabs = [
    { id: "all", label: "All Markets" },
    { id: "over_under", label: "Over/Under" },
    { id: "match_result", label: "Match Result" },
    { id: "btts", label: "BTTS" },
  ];

  const currentMarkets = marketGroups[activeTab as keyof typeof marketGroups] || [];

  // Group markets by match ID
  const groupedByMatch = currentMarkets.reduce((acc, market) => {
    const matchId = market.match.id;
    if (!acc[matchId]) {
      acc[matchId] = {
        match: market.match,
        markets: [],
      };
    }
    acc[matchId].markets.push(market);
    return acc;
  }, {} as Record<number, { match: SavedMarket['match']; markets: SavedMarket[] }>);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--surface-1)" }}>
        <Spinner size={24} color="var(--text-2)" />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--surface-1)" }}>
      {/* Header */}
      <div className="px-5 pt-safe pt-10 pb-4" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <div className="flex items-center gap-3 mb-6">
          <button type="button" onClick={() => router.back()} aria-label="Rudi nyuma">
            <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
          </button>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "var(--brand-highlight)" }}>
            <Bookmark size={20} style={{ color: "var(--brand-gold-text)" }} />
          </div>
          <div>
            <h1 className="text-xl font-black text-[var(--brand-blue-strong)]">Saved Markets</h1>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>
              {savedMarkets.length} market{savedMarkets.length !== 1 ? 's' : ''} saved
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-5 px-5 scrollbar-hide" role="tablist" aria-label="Aina za saved markets">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              aria-selected={activeTab === tab.id}
              className="px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap transition-all"
              style={{
                background: activeTab === tab.id ? "var(--brand-highlight)" : "var(--surface-2)",
                color: activeTab === tab.id ? "var(--brand-gold-text)" : "var(--text-2)",
                border: activeTab === tab.id ? "1px solid #D4AF37" : "1px solid var(--border-1)",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Generate and Share Buttons */}
        <div className="mt-4 flex flex-wrap gap-2">
          {isSelectMode ? (
            <>
              <button
                onClick={selectAllMarkets}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)]"
                style={{ background: "var(--status-success-soft)", color: "var(--status-success)", border: "1px solid var(--status-success)" }}
              >
                Chagua Zote
              </button>
              <button
                onClick={deselectAllMarkets}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)]"
                style={{ background: "var(--surface-2)", color: "var(--text-1)", border: "1px solid var(--border-1)" }}
              >
                Ghairi Zote
              </button>
              {selectedMarkets.size > 0 && (
                <button
                  onClick={() => setShowMultiDeleteModal(true)}
                  className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)]"
                  style={{ background: "var(--status-danger-soft)", color: "#FF6464", border: "1px solid var(--status-danger)" }}
                >
                  <Trash2 size={14} />
                  Futa ({selectedMarkets.size})
                </button>
              )}
              <button
                onClick={toggleSelectMode}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)]"
                style={{ background: "var(--surface-2)", color: "var(--text-1)", border: "1px solid var(--border-1)" }}
              >
                Katisha
              </button>
            </>
          ) : (
            <>
              <button
                onClick={toggleSelectMode}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)]"
                style={{ background: "var(--surface-2)", color: "var(--text-1)", border: "1px solid var(--border-1)" }}
              >
                Chagua
              </button>
              <button
                onClick={handleGeneratePDF}
                disabled={generatingPDF || currentMarkets.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: "var(--brand-highlight)", color: "var(--brand-charcoal)", border: "1px solid var(--border-gold)" }}
              >
                {generatingPDF ? (
                  <div className="w-3 h-3 rounded-full border-2 border-[var(--border-1)] border-t-white animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                {generatingPDF ? "..." : "PDF"}
              </button>
              <button
                onClick={handleShare}
                disabled={currentMarkets.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)] disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: "var(--brand-highlight)", color: "var(--brand-charcoal)", border: "1px solid var(--border-gold)" }}
              >
                <Share2 size={14} />
                Share
              </button>
              <button
                onClick={() => router.push('/public-saved-markets')}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold transition-all hover:bg-[var(--surface-2)]"
                style={{ background: "var(--status-success-soft)", color: "var(--status-success)", border: "1px solid var(--status-success)" }}
              >
                <Globe size={14} />
                Public
              </button>
            </>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="px-5 pb-8">
        {loadError ? (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-[var(--status-danger)]">{loadError}</p>
            <button
              type="button"
              onClick={() => setRetryKey((value) => value + 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-black"
              style={{ background: "#D4AF37" }}
            >
              Jaribu tena
            </button>
          </div>
        ) : currentMarkets.length === 0 ? (
          <div className="text-center py-12">
            <Bookmark size={48} style={{ color: "var(--text-3)" }} />
            <p className="text-sm mt-4" style={{ color: "var(--text-3)" }}>
              No saved markets in this category
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.values(groupedByMatch).map(({ match, markets }) => (
              <div
                key={match.id}
                className="rounded-2xl p-4 transition-all"
                style={{ background: "var(--surface-1)", border: "1px solid var(--border-1)" }}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs" style={{ color: "var(--text-3)" }}>
                        {match.league.name}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[var(--brand-blue-strong)]">
                      {match.home_team.name} vs {match.away_team.name}
                    </h3>
                  </div>
                </div>
                
                {/* Markets list */}
                <div className="space-y-2 mb-3">
                  {markets.map((market) => (
                    <div
                      key={market.id}
                      className={`flex items-center justify-between p-2 rounded-lg transition-all ${isSelectMode ? 'cursor-pointer hover:bg-[var(--surface-2)]' : ''}`}
                      style={{ background: isSelectMode && selectedMarkets.has(market.id) ? "var(--brand-highlight)" : "var(--surface-2)" }}
                      onClick={() => isSelectMode && toggleMarketSelection(market.id)}
                    >
                      <div className="flex items-center gap-2">
                        {isSelectMode && (
                          <div className={`w-5 h-5 rounded-lg flex items-center justify-center border-2 transition-all ${selectedMarkets.has(market.id) ? 'bg-[#D4AF37] border-[#D4AF37]' : 'border-white/30'}`}>
                            {selectedMarkets.has(market.id) && (
                              <div className="w-3 h-3 rounded-full bg-black" />
                            )}
                          </div>
                        )}
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--brand-highlight)", color: "var(--brand-charcoal)" }}>
                          {getMarketLabel(market.market_key)}
                        </span>
                        {market.ai_pick && (
                          <span className="text-xs font-bold" style={{ color: "var(--status-success)" }}>
                            AI: {market.ai_pick} {market.ai_confidence && `(${market.ai_confidence}%)`}
                          </span>
                        )}
                      </div>
                      {!isSelectMode && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTogglePublic(market.id);
                            }}
                            className="w-9 h-9 rounded-lg flex items-center justify-center transition-all hover:bg-[var(--surface-2)]"
                            title={market.is_public ? "Make Private" : "Make Public"}
                          >
                            {market.is_public ? (
                              <EyeOff size={16} style={{ color: "var(--brand-gold-text)" }} />
                            ) : (
                              <Globe size={16} style={{ color: "var(--text-3)" }} />
                            )}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(market.id, market.match.id, market.market_key);
                            }}
                            disabled={deletingId === market.id}
                            className="w-9 h-9 rounded-lg flex items-center justify-center transition-all hover:bg-[var(--status-danger-soft)] disabled:opacity-50"
                          >
                            {deletingId === market.id ? (
                              <div className="w-4 h-4 rounded-full border-2 border-[var(--border-1)] border-t-white animate-spin" />
                            ) : (
                              <Trash2 size={16} style={{ color: "var(--text-3)" }} />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs" style={{ color: "var(--text-3)" }}>
                  <span>
                    {new Date(match.kickoff_at).toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                  <span>
                    {markets.length} market{markets.length !== 1 ? 's' : ''} saved
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Success Modal */}
      {showSuccessModal && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: "rgba(0,0,0,0.8)" }}
          onClick={() => setShowSuccessModal(false)}
        >
          <div 
            className="rounded-2xl p-6 max-w-sm w-full mx-4"
            style={{ background: "var(--surface-1)", border: "1px solid var(--border-gold)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div 
                className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
                style={{ background: "var(--status-success-soft)" }}
              >
                <CheckCircle size={32} style={{ color: "var(--status-success)" }} />
              </div>
              <h3 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">
                PDF Imeshapakuliwa!
              </h3>
              <p className="text-sm mb-6" style={{ color: "var(--text-2)" }}>
                Faili lako la PDF limehifadhiwa kwenye kifaa chako.
              </p>
              <button
                onClick={() => setShowSuccessModal(false)}
                className="w-full py-3 rounded-xl font-bold transition-all"
                style={{ background: "#D4AF37", color: "#000" }}
              >
                Sawa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: "rgba(0,0,0,0.8)" }}
          onClick={() => setShowDeleteModal(false)}
        >
          <div 
            className="rounded-2xl p-6 max-w-sm w-full mx-4"
            style={{ background: "var(--surface-1)", border: "1px solid var(--status-danger)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div 
                className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
                style={{ background: "var(--status-danger-soft)" }}
              >
                <Trash2 size={32} style={{ color: "#FF6464" }} />
              </div>
              <h3 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">
                Futa Soko?
              </h3>
              <p className="text-sm mb-6" style={{ color: "var(--text-2)" }}>
                Unahitaji kufuta soko hili kutoka kwenye orodha yako ya saved markets?
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 py-3 rounded-xl font-bold transition-all"
                  style={{ background: "var(--surface-2)", color: "var(--text-1)" }}
                >
                  Hapana
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 py-3 rounded-xl font-bold transition-all"
                  style={{ background: "#FF6464", color: "#000" }}
                >
                  Ndiyo, Futa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      {showPDFPreview && pdfUrl && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: "rgba(0,0,0,0.9)" }}
          onClick={() => setShowPDFPreview(false)}
        >
          <div 
            className="rounded-2xl max-w-4xl w-full mx-4 max-h-[90vh] flex flex-col"
            style={{ background: "var(--surface-1)", border: "1px solid var(--border-gold)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b" style={{ borderColor: "var(--border-1)" }}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[var(--brand-blue-strong)]">
                  {isMobile ? "PDF Options" : "PDF Preview"}
                </h3>
                <button
                  onClick={() => setShowPDFPreview(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:bg-[var(--surface-2)]"
                >
                  <Trash2 size={18} style={{ color: "var(--text-2)" }} />
                </button>
              </div>
            </div>
            
            {isMobile ? (
              // Mobile: Show options instead of iframe
              <div className="flex-1 p-6 flex flex-col items-center justify-center">
                <div 
                  className="w-20 h-20 rounded-full flex items-center justify-center mb-4"
                  style={{ background: "var(--brand-highlight)" }}
                >
                  <Download size={40} style={{ color: "var(--brand-gold-text)" }} />
                </div>
                <p className="text-center mb-6" style={{ color: "var(--text-2)" }}>
                  Chagua jinsi unavyotaka kutumia PDF hii
                </p>
              </div>
            ) : (
              // Desktop: Show iframe preview
              <div className="flex-1 overflow-auto p-4">
                <iframe
                  src={pdfUrl}
                  className="w-full h-full rounded-lg"
                  style={{ minHeight: "500px" }}
                />
              </div>
            )}
            
            <div className="p-4 border-t flex gap-3" style={{ borderColor: "var(--border-1)" }}>
              <button
                onClick={handleShare}
                className="flex-1 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                style={{ background: "var(--brand-highlight)", color: "var(--brand-charcoal)", border: "1px solid var(--border-gold)" }}
              >
                <Share2 size={16} />
                Share
              </button>
              <button
                onClick={() => setShowPDFPreview(false)}
                className="flex-1 py-3 rounded-xl font-bold transition-all"
                style={{ background: "var(--surface-2)", color: "var(--text-1)" }}
              >
                Funga
              </button>
              <button
                onClick={isMobile ? handleOpenPDFInNewTab : handleDownloadPDF}
                className="flex-1 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                style={{ background: "#D4AF37", color: "#000" }}
              >
                <Download size={16} />
                {isMobile ? "Fungua" : "Pakua"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: "rgba(0,0,0,0.8)" }}
          onClick={() => setShowShareModal(false)}
        >
          <div 
            className="rounded-2xl p-6 max-w-sm w-full mx-4"
            style={{ background: "var(--surface-1)", border: "1px solid var(--border-gold)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div 
                className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
                style={{ background: "var(--brand-highlight)" }}
              >
                <Share2 size={32} style={{ color: "var(--brand-gold-text)" }} />
              </div>
              <h3 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">
                Share Saved Markets
              </h3>
              <p className="text-sm mb-6" style={{ color: "var(--text-2)" }}>
                Chagua jinsi unavyotaka kushare saved markets zako
              </p>
              
              <div className="space-y-3 w-full">
                <button
                  onClick={handleCopyLink}
                  className="w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-3"
                  style={{ background: "var(--surface-2)", color: "var(--text-1)" }}
                >
                  <Copy size={18} />
                  Copy Link
                </button>
                <button
                  onClick={handleShareWhatsApp}
                  className="w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-3"
                  style={{ background: "#25D366", color: "#000" }}
                >
                  <MessageCircle size={18} />
                  WhatsApp
                </button>
                <button
                  onClick={handleShareTelegram}
                  className="w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-3"
                  style={{ background: "#0088cc", color: "#FFFFFF" }}
                >
                  <Send size={18} />
                  Telegram
                </button>
              </div>
              
              <button
                onClick={() => setShowShareModal(false)}
                className="w-full py-3 rounded-xl font-bold transition-all mt-4"
                style={{ background: "var(--surface-1)", color: "var(--text-2)" }}
              >
                Ghairi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Delete Confirmation Modal */}
      {showMultiDeleteModal && (
        <div 
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ background: "rgba(0,0,0,0.8)" }}
          onClick={() => setShowMultiDeleteModal(false)}
        >
          <div 
            className="rounded-2xl p-6 max-w-sm w-full mx-4"
            style={{ background: "var(--surface-1)", border: "1px solid var(--status-danger)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center">
              <div 
                className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
                style={{ background: "var(--status-danger-soft)" }}
              >
                <Trash2 size={32} style={{ color: "#FF6464" }} />
              </div>
              <h3 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">
                Futa Masoko?
              </h3>
              <p className="text-sm mb-6" style={{ color: "var(--text-2)" }}>
                Unahitaji kufuta {selectedMarkets.size} masoko kutoka kwenye orodha yako ya saved markets?
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={() => setShowMultiDeleteModal(false)}
                  className="flex-1 py-3 rounded-xl font-bold transition-all"
                  style={{ background: "var(--surface-2)", color: "var(--text-1)" }}
                >
                  Hapana
                </button>
                <button
                  onClick={confirmMultiDelete}
                  className="flex-1 py-3 rounded-xl font-bold transition-all"
                  style={{ background: "#FF6464", color: "#000" }}
                >
                  Ndiyo, Futa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alert Modal */}
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal({ ...alertModal, isOpen: false })}
        title={alertModal.title}
        message={alertModal.message}
        variant={alertModal.variant}
      />
    </div>
  );
}
