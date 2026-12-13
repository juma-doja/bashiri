"use client";
import { useRouter } from "next/navigation";
import { Crown, Target, TrendingUp, Zap, Settings, LogOut, Award, Calendar, Camera, Loader2, Edit2, Share2, MapPin, ChevronLeft, ChevronRight, X, Flame, BarChart3, Power, Eye, Trash2, Trophy, Music2, Gamepad2, ImagePlus, Ticket } from "lucide-react";
import { useAuthStore } from "@/stores/auth.store";
import { PremiumButton } from "@/components/ui/Button";
import { PremiumCard, GlassCard } from "@/components/ui/GlassCard";
import { PremiumBadge } from "@/components/ui/Badge";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useRef, useEffect } from "react";
import { updateAvatar, completeProfile, deleteAccount, updateBackgroundImage } from "@/lib/api/auth";
import { getUserTips } from "@/lib/api/tips";
import type { UserTipList } from "@/lib/types/tips";
import { ShareProfileModal } from "@/components/profile/ShareProfileModal";
import { QRCodeModal } from "@/components/profile/QRCodeModal";
import { AlertModal } from "@/components/ui/AlertModal";

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout, setUser } = useAuthStore();
  const [uploading, setUploading] = useState(false);
  const [uploadingBackground, setUploadingBackground] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [editDob, setEditDob] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backgroundInputRef = useRef<HTMLInputElement>(null);
  const [userTips, setUserTips] = useState<UserTipList[]>([]);
  const [loadingTips, setLoadingTips] = useState(true);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [alertModal, setAlertModal] = useState<{ isOpen: boolean; title: string; message: string; variant: "success" | "error" | "warning" | "info" }>({
    isOpen: false,
    title: "",
    message: "",
    variant: "info"
  });
  const [viewAvatarModal, setViewAvatarModal] = useState<{ isOpen: boolean; imageUrl: string }>({ isOpen: false, imageUrl: "" });
  const [deleteConfirmModal, setDeleteConfirmModal] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Check for reduced motion preference

  useEffect(() => {
    if (user?.username) {
      fetchUserTips();
    }
  }, [user?.username]);

  async function fetchUserTips() {
    try {
      if (!user?.username) return;
      const data = await getUserTips(user.username);
      setUserTips(data.results || []);
    } catch (error) {
      console.error("Failed to fetch user tips:", error);
    } finally {
      setLoadingTips(false);
    }
  }

  // Calculate user tip stats
  const totalTips = userTips.length;
  const settledTips = userTips.filter((tip) => ['CORRECT', 'INCORRECT', 'VOID'].includes(tip.status));
  const correctTips = userTips.filter((tip) => tip.status === 'CORRECT');
  const accuracy = settledTips.length > 0 ? Math.round((correctTips.length / settledTips.length) * 100) : 0;
  
  // Calculate current streak
  const calculateStreak = () => {
    let streak = 0;
    const sortedTips = [...userTips].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    for (const tip of sortedTips) {
      if (tip.status === 'CORRECT') {
        streak++;
      } else if (tip.status === 'INCORRECT') {
        break;
      }
    }
    return streak;
  };
  const currentStreak = calculateStreak();

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4 pb-32">
        <div className="w-full max-w-sm rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-6 text-center shadow-[var(--card-shadow)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--brand-highlight)] text-[#1C1712]"><Crown size={28} /></div>
          <h1 className="text-xl font-black text-[var(--brand-blue-strong)]">Ingia kuona profaili yako</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--text-2)]">Profaili, tiketi zako, video na rekodi zako zinapatikana ukiwa umeingia.</p>
          <button type="button" onClick={() => router.push("/login")} className="mt-5 flex min-h-12 w-full items-center justify-center rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--brand-blue-strong)] font-black text-[#FFF8EC] shadow-[0_4px_0_0_rgba(0,0,0,0.35)]">
            Ingia
          </button>
          <button type="button" onClick={() => router.push("/login?tab=register")} className="mt-2 flex min-h-11 w-full items-center justify-center rounded-2xl text-sm font-bold text-[var(--text-1)] underline-offset-4 hover:underline">
            Huna akaunti? Jisajili bure
          </button>
        </div>
      </div>
    );
  }

  // Initialize edit values when user is available
  async function handleAvatarUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setAlertModal({
        isOpen: true,
        title: "Picha Kubwa Sana",
        message: "Picha isiyozidi 5MB inaruhusiwa.",
        variant: "warning"
      });
      return;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setAlertModal({
        isOpen: true,
        title: "Aina ya Picha",
        message: "Aina ya picha inaruhusiwa: JPEG, PNG, au WebP.",
        variant: "warning"
      });
      return;
    }

    setUploading(true);
    try {
      const updatedUser = await updateAvatar(file);
      setUser(updatedUser);
    } catch (error) {
      setAlertModal({
        isOpen: true,
        title: "Imeshindwa",
        message: "Imeshindwa ku-upload picha. Jaribu tena.",
        variant: "error"
      });
    } finally {
      setUploading(false);
    }
  }

  function handleCameraClick() {
    fileInputRef.current?.click();
  }

  function handleBackgroundClick() {
    backgroundInputRef.current?.click();
  }

  async function handleBackgroundUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB max for background)
    if (file.size > 10 * 1024 * 1024) {
      setAlertModal({
        isOpen: true,
        title: "Picha Kubwa Sana",
        message: "Picha ya background isiyozidi 10MB inaruhusiwa.",
        variant: "warning"
      });
      return;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setAlertModal({
        isOpen: true,
        title: "Aina ya Picha",
        message: "Aina ya picha inaruhusiwa: JPEG, PNG, au WebP.",
        variant: "warning"
      });
      return;
    }

    setUploadingBackground(true);
    try {
      const updatedUser = await updateBackgroundImage(file);
      setUser(updatedUser);
      setAlertModal({
        isOpen: true,
        title: "Imefanikiwa",
        message: "Background image imesasiliwa kwa mafanikio!",
        variant: "success"
      });
    } catch (error) {
      setAlertModal({
        isOpen: true,
        title: "Imeshindika",
        message: "Imeshindika ku-upload background image. Jaribu tena.",
        variant: "error"
      });
    } finally {
      setUploadingBackground(false);
    }
  }

  function handleAvatarView(imageUrl: string) {
    setViewAvatarModal({ isOpen: true, imageUrl });
  }

  async function handleProfileSave() {
    if (!editUsername || !editDob) {
      setAlertModal({
        isOpen: true,
        title: "Taarifa Zinazokosea",
        message: "Tafadhali jaza username na tarehe ya kuzaliwa.",
        variant: "warning"
      });
      return;
    }

    setSavingProfile(true);
    try {
      const updatedUser = await completeProfile(editUsername, editDob);
      setUser(updatedUser);
      setEditingProfile(false);
    } catch (error) {
      setAlertModal({
        isOpen: true,
        title: "Imeshindika",
        message: "Imeshindika kuhifadhi mabadiliko. Jaribu tena.",
        variant: "error"
      });
    } finally {
      setSavingProfile(false);
    }
  }

  function handleEditProfileClick() {
    if (!user) return;
    setEditUsername(user.username || "");
    setEditDob(user.date_of_birth || "");
    setEditingProfile(true);
  }

  async function handleDeleteAccount() {
    setIsDeletingAccount(true);
    try {
      await deleteAccount();
      logout();
      router.push("/login");
    } catch (error) {
      setAlertModal({
        isOpen: true,
        title: "Imeshindika",
        message: "Imeshindika kufuta akaunti. Jaribu tena.",
        variant: "error"
      });
    } finally {
      setIsDeletingAccount(false);
      setDeleteConfirmModal(false);
    }
  }

  const quickActions = [
    { label: "Tiketi yangu", hint: "Tiketi na machaguo yako", href: "/saved-markets", icon: Ticket, tone: "#F2A52F", ink: "#1C1712" },
    { label: "Analytics", hint: "Rekodi ya Bashiri Pick", href: "/bashiri-pick-analytics", icon: BarChart3, tone: "#1C1712", ink: "#F2A52F" },
    { label: "Video Zangu", hint: "Mic na reels zako", href: "/history", icon: Calendar, tone: "#C2410C", ink: "#FFFFFF" },
    { label: "Malipo", hint: "Historia ya PRO", href: "/profile/payment-history", icon: Crown, tone: "#B86A12", ink: "#FFFFFF" },
    { label: "Music", hint: "Nyimbo za siku ya mechi", href: "/music", icon: Music2, tone: "#15803D", ink: "#FFFFFF" },
    { label: "Mada", hint: "Changamoto na zawadi", href: "/gamification", icon: Gamepad2, tone: "#6D28D9", ink: "#FFFFFF" },
    { label: "Settings", hint: "Timu, ligi, arifa", href: "/settings", icon: Settings, tone: "#4A3D33", ink: "#FFFFFF" },
  ];

  return (
    <div className="min-h-dvh bg-[var(--surface-0)] pb-32">
      <div className="mx-auto w-full max-w-5xl px-3 pt-3 sm:px-6 sm:pt-6" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}>
        {/* Cover */}
        <div className="relative h-44 overflow-hidden rounded-[28px] border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)] sm:h-64">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={user.background_image_url || "/landing/hero-fans.webp"}
            alt="Picha ya juu ya profaili"
            className="absolute inset-0 h-full w-full object-cover object-[50%_25%]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(28,23,18,0.15)_0%,rgba(28,23,18,0.25)_45%,rgba(28,23,18,0.85)_100%)]" />

          <motion.button
            onClick={handleBackgroundClick}
            disabled={uploadingBackground}
            whileTap={{ scale: 0.95 }}
            className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 rounded-full border border-white/30 bg-black/45 px-3 py-2 text-xs font-bold text-white backdrop-blur transition hover:bg-black/60 disabled:opacity-50"
            title="Badilisha picha ya juu"
          >
            {uploadingBackground ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
            <span className="hidden sm:inline">Badilisha cover</span>
          </motion.button>
          <input ref={backgroundInputRef} type="file" accept="image/jpeg,image/png,image/jpg,image/webp" onChange={handleBackgroundUpload} className="hidden" />

          <div className="absolute right-3 top-3 z-10 flex gap-2">
            <motion.button onClick={() => setShareModalOpen(true)} whileTap={{ scale: 0.9 }} aria-label="Shiriki profaili"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/45 text-white backdrop-blur transition hover:bg-black/60">
              <Share2 size={17} />
            </motion.button>
            <motion.button onClick={() => router.push("/settings")} whileTap={{ scale: 0.9 }} aria-label="Settings"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/45 text-white backdrop-blur transition hover:bg-black/60">
              <Settings size={17} />
            </motion.button>
          </div>
        </div>

        {/* Identity card */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="relative z-10 mx-2 -mt-12 rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-4 shadow-[var(--card-shadow)] sm:mx-6 sm:-mt-16 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="relative -mt-14 shrink-0 sm:-mt-20">
                <div
                  className="relative flex h-24 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-full border-4 border-[var(--surface-1)] bg-[var(--brand-highlight)] text-3xl font-black text-[#1C1712] shadow-[0_0_0_3px_#1C1712] sm:h-28 sm:w-28"
                  onClick={() => user.avatar_url && handleAvatarView(user.avatar_url)}
                >
                  {user.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.avatar_url} alt="Picha ya profaili" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    user.username?.[0]?.toUpperCase() || "?"
                  )}
                  {user.avatar_url && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity hover:opacity-100">
                      <Eye size={22} className="text-white" />
                    </div>
                  )}
                </div>
                <motion.button
                  onClick={handleCameraClick}
                  disabled={uploading}
                  whileTap={{ scale: 0.92 }}
                  className="absolute -bottom-1 -right-1 z-20 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#1C1712] bg-[var(--brand-highlight)] text-[#1C1712] shadow-[0_3px_0_0_#1C1712] disabled:opacity-50"
                  title="Badilisha picha ya profaili"
                >
                  {uploading ? <Loader2 size={17} className="animate-spin" /> : <Camera size={17} />}
                </motion.button>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/jpg,image/webp" onChange={handleAvatarUpload} className="hidden" />
              </div>

              <div className="min-w-0 pb-1">
                <h1 className="truncate text-2xl font-black tracking-tight text-[var(--brand-blue-strong)] sm:text-3xl">@{user.username}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {user.is_subscription_active ? (
                    <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#1C1712] bg-[var(--brand-highlight)] px-2.5 py-0.5 text-[11px] font-black text-[#1C1712]"><Crown size={12} /> PRO</span>
                  ) : (
                    <span className="rounded-full border border-[var(--border-2)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-1)]">Member</span>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--text-2)]"><MapPin size={12} /> Tanzania</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button type="button" onClick={handleEditProfileClick}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--brand-blue-strong)] px-4 text-sm font-black text-[#FFF8EC] shadow-[0_4px_0_0_rgba(0,0,0,0.35)] sm:flex-none">
                <Edit2 size={15} /> Hariri profaili
              </button>
              <button type="button" onClick={() => setShareModalOpen(true)}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] px-4 text-sm font-black text-[var(--text-1)] shadow-[0_4px_0_0_#1C1712] sm:flex-none">
                <Share2 size={15} /> Shiriki
              </button>
            </div>
          </div>
          {user.phone_number && (
            <p className="mt-4 border-t border-dashed border-[var(--border-2)] pt-3 text-sm text-[var(--text-2)]">
              Namba ya simu: <b className="text-[var(--text-1)]">{user.phone_number}</b>
            </p>
          )}
        </motion.section>

        {/* PRO upsell */}
        {!user.is_subscription_active && (
          <motion.button
            type="button"
            onClick={() => router.push("/subscribe")}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-5 flex w-full items-center justify-between gap-3 rounded-[24px] border-2 border-[var(--card-edge)] bg-[var(--brand-blue-strong)] p-4 text-left shadow-[var(--card-shadow)] sm:p-5"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-highlight)] text-[#1C1712]"><Crown size={20} /></span>
              <span>
                <span className="block text-base font-black text-[#FFF8EC]">Panda Bashiri PRO</span>
                <span className="block text-xs text-[#FFF8EC]/75">Fungua masoko yote 9 na Bashiri Pick kamili</span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--brand-highlight)] px-3 py-1.5 text-xs font-black text-[#1C1712]">Fungua <ChevronRight size={14} /></span>
          </motion.button>
        )}

        {/* Quick actions */}
        <h2 className="mb-3 mt-7 px-1 text-xs font-black uppercase tracking-[0.2em] text-[var(--brand-gold-text)]">Akaunti yako</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {quickActions.map((a, i) => {
            const Icon = a.icon;
            return (
              <motion.button
                key={a.href}
                type="button"
                onClick={() => router.push(a.href)}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i, type: "spring", stiffness: 300, damping: 24 }}
                whileHover={{ y: -3 }}
                whileTap={{ y: 1 }}
                className="group flex min-h-[112px] flex-col justify-between rounded-[22px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-3.5 text-left shadow-[var(--card-shadow)] transition-shadow hover:shadow-[var(--card-shadow-hover)] sm:p-4"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: a.tone, color: a.ink }}><Icon size={20} /></span>
                  <ChevronRight size={16} className="mt-1 text-[var(--text-2)] transition-transform group-hover:translate-x-0.5" />
                </span>
                <span>
                  <span className="block text-sm font-black text-[var(--text-1)]">{a.label}</span>
                  <span className="block text-[11px] leading-4 text-[var(--text-2)]">{a.hint}</span>
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Matchday video */}
        <div className="relative mt-6 overflow-hidden rounded-[24px] border-2 border-[var(--card-edge)] bg-black shadow-[var(--card-shadow)]">
          <video autoPlay muted loop playsInline preload="metadata" aria-label="Video ya Bashiri" className="aspect-video w-full object-cover sm:aspect-[21/9]">
            <source src="/splash-background.mp4" type="video/mp4" />
          </video>
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(28,23,18,0.85))]" />
          <p className="absolute bottom-3 left-4 text-sm font-black text-[#FFF8EC]">Bashiri · siku ya mechi</p>
        </div>

        {/* Account zone */}
        <h2 className="mb-3 mt-8 px-1 text-xs font-black uppercase tracking-[0.2em] text-[var(--status-danger)]">Usalama wa akaunti</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => { logout(); router.push("/login"); }}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] text-sm font-black text-[var(--text-1)] shadow-[0_4px_0_0_#1C1712]">
            <Power size={16} /> Toka kwenye akaunti
          </button>
          <button type="button" onClick={() => setDeleteConfirmModal(true)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-[#7F1D1D] bg-[#DC2626] text-sm font-black text-white shadow-[0_4px_0_0_#7F1D1D]">
            <Trash2 size={16} /> Futa akaunti
          </button>
        </div>
      </div>

      {/* Profile Edit Modal */}
      <AnimatePresence>
        {editingProfile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-5"
            onClick={() => setEditingProfile(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-[var(--surface-1)] rounded-3xl p-6 border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-[var(--brand-blue-strong)]">Hariri Profaili</h2>
                <button
                  onClick={() => setEditingProfile(false)}
                  className="w-8 h-8 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-1)] hover:bg-[var(--surface-2)] transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--text-2)] mb-2">
                    Username
                  </label>
                  <input
                    type="text"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-[var(--surface-1)] border border-[var(--border-1)] rounded-xl text-[var(--text-1)] placeholder-[var(--text-3)] focus:outline-none focus:border-[var(--brand-primary)] transition-colors"
                    placeholder="Weka username"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--text-2)] mb-2">
                    Tarehe ya Kuzaliwa
                  </label>
                  <input
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                    className="w-full px-4 py-3 bg-[var(--surface-1)] border border-[var(--border-1)] rounded-xl text-[var(--text-1)] placeholder-[var(--text-3)] focus:outline-none focus:border-[var(--brand-primary)] transition-colors"
                  />
                </div>

                <PremiumButton
                  onClick={handleProfileSave}
                  disabled={savingProfile}
                  size="lg"
                  fullWidth
                  className="mt-6"
                >
                  {savingProfile ? (
                    <Loader2 size={20} className="animate-spin" />
                  ) : (
                    "Hifadhi Mabadiliko"
                  )}
                </PremiumButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Profile Modal */}
      <ShareProfileModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        username={user?.username || ""}
        onOpenQR={() => setQrModalOpen(true)}
      />

      {/* QR Code Modal */}
      <QRCodeModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        username={user?.username || ""}
      />

      {/* Avatar View Modal */}
      <AnimatePresence>
        {viewAvatarModal.isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
            onClick={() => setViewAvatarModal({ isOpen: false, imageUrl: "" })}
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative max-w-lg w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={viewAvatarModal.imageUrl}
                alt="Profile Full Size"
                className="w-full h-auto rounded-2xl shadow-2xl"
              />
              <button
                onClick={() => setViewAvatarModal({ isOpen: false, imageUrl: "" })}
                className="absolute -top-4 -right-4 w-10 h-10 rounded-full bg-[var(--surface-2)] backdrop-blur-sm flex items-center justify-center text-[var(--text-1)] hover:bg-[var(--surface-2)] transition-colors"
              >
                <X size={20} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Alert Modal */}
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal({ ...alertModal, isOpen: false })}
        title={alertModal.title}
        message={alertModal.message}
        variant={alertModal.variant}
      />

      {/* Delete Account Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setDeleteConfirmModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="bg-[var(--surface-1)] rounded-2xl p-6 max-w-md w-full border border-[var(--status-danger)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-[var(--status-danger-soft)] flex items-center justify-center">
                  <Trash2 size={24} className="text-[var(--status-danger)]" />
                </div>
                <h2 className="text-xl font-bold text-[var(--brand-blue-strong)]">Futa Akaunti</h2>
              </div>
              <p className="text-[var(--text-2)] mb-6 leading-relaxed">
                Una hakika unataka kufuta akaunti yako? Hatua hii haiwezi kurudishwa. Data yote itafutwa pamoja na:
              </p>
              <ul className="text-[var(--text-2)] mb-6 space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  Profile na avatar
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  Predictions na track record
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  Subscription na malipo
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  Video na reactions
                </li>
              </ul>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirmModal(false)}
                  disabled={isDeletingAccount}
                  className="flex-1 px-4 py-3 rounded-xl bg-[var(--surface-2)] text-[var(--text-1)] font-medium hover:bg-[var(--surface-2)] transition-colors disabled:opacity-50"
                >
                  Ghairi
                </button>
                <button
                  onClick={handleDeleteAccount}
                  disabled={isDeletingAccount}
                  className="flex-1 px-4 py-3 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeletingAccount ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Inafuta...
                    </>
                  ) : (
                    "Futa Akaunti"
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
