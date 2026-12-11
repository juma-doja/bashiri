"use client";
import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Film, Target, TrendingUp, Award, Loader2, User, Calendar, Heart, Eye, ArrowLeft, Flame, Medal, Brain, CheckCircle, XCircle, Clock, Shield, Crown, Users, Zap, Star, UserPlus, UserMinus, Trophy, ImagePlus } from "lucide-react";
import { getPublicProfile, followUser, unfollowUser, checkFollowStatus, getFollowing, updateBackgroundImage } from "@/lib/api/auth";
import { getUserTips, getTipLeaderboard } from "@/lib/api/tips";
import { getUserProgress } from "@/lib/api/gamification";
import { MicVideoCard } from "@/components/mic/MicVideoCard";
import { MicReaction } from "@/lib/api/mic";
import { TipPerformance, UserTipList } from "@/lib/types/tips";
import { TipCard } from "@/components/tips/TipCard";
import { VerifiedBadges } from "@/components/tips/VerifiedBadges";
import { useAuthStore } from "@/stores/auth.store";

export default function PublicProfilePage() {
  const params = useParams();
  const router = useRouter();
  const username = params.username as string;
  const { user: currentUser } = useAuthStore();

  const [profileData, setProfileData] = useState<any>(null);
  const [tipPerformance, setTipPerformance] = useState<TipPerformance | null>(null);
  const [userTips, setUserTips] = useState<UserTipList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "tips" | "mic">("overview");
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [serverFollowStatus, setServerFollowStatus] = useState<boolean | null>(null);
  const [followersCount, setFollowersCount] = useState<number | null>(null);
  const [userProgress, setUserProgress] = useState<any>(null);
  const [uploadingBackground, setUploadingBackground] = useState(false);
  const backgroundInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadProfile();
  }, [username]);

  // Helper functions for user tip stats
  const calculateUserAccuracy = (tips: any[]) => {
    const settled = tips.filter((t: any) => ['CORRECT', 'INCORRECT', 'VOID'].includes(t.status));
    const correct = tips.filter((t: any) => t.status === 'CORRECT');
    return settled.length > 0 ? Math.round((correct.length / settled.length) * 100) : 0;
  };

  const calculateUserStreak = (tips: any[]) => {
    let streak = 0;
    let bestStreak = 0;
    const sortedTips = [...tips].sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    for (const tip of sortedTips) {
      if (tip.status === 'CORRECT') {
        streak++;
        bestStreak = Math.max(bestStreak, streak);
      } else if (tip.status === 'INCORRECT') {
        streak = 0;
      }
    }
    return bestStreak;
  };

  const loadProfile = async () => {
    try {
      setLoading(true);

      const [profile, performance, tips] = await Promise.all([
        getPublicProfile(username),
        getTipLeaderboard().then(data => {
          const userPerf = data.results.find((p: TipPerformance) => p.user.username === username);
          return userPerf || null;
        }),
        getUserTips(username).then(data => data.results || [])
      ]);

      setProfileData(profile);
      setTipPerformance(performance);
      setUserTips(tips);

      // Set followers count from server response
      if (profile.user && profile.user.followers_count !== undefined) {
        setFollowersCount(profile.user.followers_count);
      }

      // Load gamification progress
      try {
        const progressData = await getUserProgress();
        setUserProgress(progressData);
      } catch (err) {
        console.error('Failed to load gamification progress:', err);
      }

      // Use follow status from backend response
      if (profile.is_following !== undefined) {
        setIsFollowing(profile.is_following);
        setServerFollowStatus(profile.is_following);
      } else if (currentUser && profile.user.username !== currentUser.username) {
        // Fallback: Check if current user is following this profile
        try {
          const followStatus = await checkFollowStatus(username);
          setIsFollowing(followStatus.is_following);
          setServerFollowStatus(followStatus.is_following);
        } catch (err) {
          // If check-follow endpoint doesn't exist, try to infer from following list
          try {
            const followingData = await getFollowing();
            const isFollowing = followingData.results.some((u: any) => u.username === username);
            setIsFollowing(isFollowing);
            setServerFollowStatus(isFollowing);
          } catch (err2) {
            // If that also fails, default to false
            console.error('Failed to check follow status via following list:', err2);
            setIsFollowing(false);
            setServerFollowStatus(false);
          }
        }
      } else {
        setIsFollowing(false);
        setServerFollowStatus(false);
      }
    } catch (err: any) {
      console.error('Error loading profile:', err);
      setError("Mtumiaji hapatikani.");
    } finally {
      setLoading(false);
    }
  };

  const handleFollow = async () => {
    if (!currentUser) {
      router.push('/login');
      return;
    }

    try {
      setFollowLoading(true);
      if (isFollowing) {
        await unfollowUser(username);
        setIsFollowing(false);
        setServerFollowStatus(false);
        if (followersCount !== null) {
          setFollowersCount(Math.max(0, followersCount - 1));
        }
        if (profileData?.user) {
          setProfileData({
            ...profileData,
            user: {
              ...profileData.user,
              followers_count: Math.max(0, (profileData.user.followers_count || 0) - 1)
            }
          });
        }
      } else {
        await followUser(username);
        setIsFollowing(true);
        setServerFollowStatus(true);
        if (followersCount !== null) {
          setFollowersCount(followersCount + 1);
        }
        if (profileData?.user) {
          setProfileData({
            ...profileData,
            user: {
              ...profileData.user,
              followers_count: (profileData.user.followers_count || 0) + 1
            }
          });
        }
      }
    } catch (error: any) {
      console.error('Follow/unfollow error:', error);
      
      // Handle case where user is already following (backend returns 400)
      if (error?.message?.includes('Umesha follow mtumiaji huyu') || 
          error?.message?.includes('already following')) {
        // Update local state to reflect that they are following
        setIsFollowing(true);
        setServerFollowStatus(true);
        return; // Don't show error to user
      }
      
      // Handle case where user is not following (for unfollow)
      if (error?.message?.includes('Huja follow mtumiaji huyu') || 
          error?.message?.includes('not following')) {
        // Update local state to reflect that they are not following
        setIsFollowing(false);
        setServerFollowStatus(false);
        return; // Don't show error to user
      }
    } finally {
      setFollowLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh px-5 pt-safe pt-10 pb-4 flex items-center justify-center" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <div className="text-center">
          <Loader2 size={48} className="text-[var(--text-3)] animate-spin mx-auto mb-4" />
          <p className="text-[var(--text-3)]">Inapakia profaili...</p>
        </div>
      </div>
    );
  }

  if (error || !profileData) {
    return (
      <div className="min-h-dvh px-5 pt-safe pt-10 pb-4 flex items-center justify-center" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 32px)" }}>
        <div className="text-center">
          <div className="w-20 h-20 rounded-full bg-[var(--surface-1)] flex items-center justify-center mx-auto mb-4">
            <User size={40} className="text-[var(--text-3)]" />
          </div>
          <h3 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">Mtumiaji Hapatikani</h3>
          <p className="text-sm text-[var(--text-3)] mb-6">
            Profaili unayotafuta haipo.
          </p>
          <button
            onClick={() => router.push("/home")}
            className="px-6 py-3 rounded-xl font-bold bg-gradient-to-r from-[var(--brand-blue-strong)] to-[var(--brand-blue)] text-[var(--brand-on-primary)] hover:opacity-90 transition-opacity"
          >
            Rudi Nyumbani
          </button>
        </div>
      </div>
    );
  }

  const user = profileData.user;
  const micReactions = profileData.mic_reactions || [];
  const micCount = profileData.mic_count || 0;
  const userTipsList = userTips || [];

  // Check if this is the current user's profile
  const isOwnProfile = currentUser?.username === username;

  // Background upload functions (only for own profile)
  function handleBackgroundClick() {
    backgroundInputRef.current?.click();
  }

  async function handleBackgroundUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB max for background)
    if (file.size > 10 * 1024 * 1024) {
      alert("Background image isiyozidi 10MB inaruhusiwa.");
      return;
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      alert("Aina ya picha inaruhusiwa: JPEG, PNG, au WebP.");
      return;
    }

    setUploadingBackground(true);
    try {
      const updatedUser = await updateBackgroundImage(file);
      // Update current user in store
      // Note: This only works for own profile
      setProfileData({ ...profileData, user: updatedUser });
    } catch (error) {
      alert("Imeshindika ku-upload background image. Jaribu tena.");
    } finally {
      setUploadingBackground(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--surface-0)] px-4 pb-24 pt-safe pt-10 text-[var(--text-1)] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex items-center gap-3">
        <button onClick={() => router.back()} aria-label="Rudi nyuma">
          <ArrowLeft size={20} style={{ color: "var(--text-2)" }} />
        </button>
        <div className="w-10 h-10 rounded-full bg-[var(--brand-blue)] flex items-center justify-center">
          <User size={20} className="text-[var(--brand-on-primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-[var(--brand-blue-strong)]">Profaili</h1>
          <p className="text-sm text-[var(--text-3)]">Performance analytics & tips</p>
        </div>
      </div>

      {/* Cover Section with Background Image */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative h-48 overflow-hidden rounded-2xl mb-6"
      >
        {/* User Background Image or Default */}
        <div className="absolute inset-0">
          {user.background_image_url ? (
            <img
              src={user.background_image_url}
              alt="Profile Background"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[var(--surface-1)] via-[var(--surface-1)] to-[var(--surface-1)]" />
          )}
        </div>

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#0A0A0A]" />

        {/* Profile Content */}
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[var(--brand-blue)] flex items-center justify-center">
              <User size={20} className="text-[var(--brand-on-primary)]" />
            </div>
            <div>
              <h1 className="text-lg font-black text-[var(--brand-blue-strong)]">Profaili</h1>
              <p className="text-xs text-[var(--text-3)]">Performance analytics & tips</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Profile Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative mb-6 overflow-hidden rounded-[30px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-[var(--card-shadow)]"
      >
        {/* Top accent line */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[var(--brand-blue-strong)] to-[#2B221B]" />

        <div className="mb-6 flex items-center gap-4">
          <div className="relative">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.username}
                className="w-24 h-24 rounded-full object-cover border-4 border-[var(--border-1)] ring-2 ring-[var(--brand-blue-strong)]"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[var(--brand-blue-strong)] to-[#2B221B] flex items-center justify-center border-4 border-[var(--border-1)] ring-2 ring-[var(--brand-blue-strong)]">
                <span className="text-3xl font-bold text-[var(--text-1)]">
                  {user.username?.[0]?.toUpperCase()}
                </span>
              </div>
            )}
            {/* Verified badge */}
            {tipPerformance && tipPerformance.total_tips >= 10 && (
              <div className="absolute -bottom-2 -right-2 bg-[var(--brand-blue-strong)] rounded-full p-2">
                <Shield size={16} className="text-[var(--text-1)]" />
              </div>
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-2xl font-bold text-[var(--brand-blue-strong)]">@{user.username}</h2>
              {tipPerformance && tipPerformance.total_tips >= 10 && (
                <div className="flex items-center gap-1 px-2 py-0.5 bg-[var(--status-success-soft)] rounded-full border border-[var(--status-success)]">
                  <CheckCircle size={12} className="text-[var(--status-success)]" />
                  <span className="text-xs font-bold text-[var(--status-success)]">Verified</span>
                </div>
              )}
            </div>
            <p className="text-sm text-[var(--text-3)] mb-2">
              Member since {new Date(user.date_joined).toLocaleDateString('sw-KE', { year: 'numeric', month: 'long' })}
            </p>
            <div className="flex items-center gap-4 text-sm mb-3">
              <div className="flex items-center gap-1 text-[var(--text-2)]">
                <Users size={14} />
                <span>{followersCount !== null ? followersCount : (user.followers_count || 0)} followers</span>
              </div>
              {tipPerformance && tipPerformance.tipster_score > 0 && (
                <div className="flex items-center gap-1">
                  <Star size={14} className="text-[var(--status-warning)]" />
                  <span className="text-[var(--status-warning)] font-bold">{tipPerformance.tipster_score}</span>
                </div>
              )}
            </div>
            
            {/* Follow/Unfollow Button */}
            {currentUser && user.username !== currentUser.username && (
              <button
                onClick={handleFollow}
                disabled={followLoading}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm transition-all ${
                  isFollowing
                    ? 'bg-[var(--surface-2)] text-[var(--text-2)] hover:bg-[var(--surface-3)]'
                    : 'bg-gradient-to-r from-[var(--brand-blue-strong)] to-[#2B221B] text-white hover:opacity-90'
                } ${followLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {followLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : isFollowing ? (
                  <>
                    <UserMinus size={16} />
                    <span>Unfollow</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={16} />
                    <span>Follow</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Enhanced Stats */}
        {tipPerformance ? (
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="bg-gradient-to-br from-[var(--brand-blue-strong)] to-[#2B221B] rounded-2xl p-4 text-center border border-[var(--brand-blue)]">
              <p className="text-2xl font-black text-[var(--text-1)] mb-1">{tipPerformance.total_tips}</p>
              <p className="text-xs text-[var(--text-3)]">Verified Tips</p>
            </div>
            <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 rounded-2xl p-4 text-center border border-[var(--status-success)]">
              <p className="text-2xl font-black text-[var(--text-1)] mb-1">{tipPerformance.accuracy_percentage}%</p>
              <p className="text-xs text-[var(--text-3)]">Accuracy</p>
            </div>
            <div className="bg-gradient-to-br from-orange-500/10 to-red-500/10 rounded-2xl p-4 text-center border border-[var(--status-warning)]">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Flame size={16} className={tipPerformance.current_streak >= 3 ? 'text-[var(--status-warning)]' : 'text-[var(--text-2)]'} />
                <p className="text-2xl font-black text-[var(--text-1)]">{tipPerformance.current_streak}</p>
              </div>
              <p className="text-xs text-[var(--text-3)]">Current Streak</p>
            </div>
            <div className="bg-gradient-to-br from-yellow-500/10 to-amber-500/10 rounded-2xl p-4 text-center border border-[var(--status-warning)]">
              <p className="text-2xl font-black text-[var(--text-1)] mb-1">{tipPerformance.best_streak}</p>
              <p className="text-xs text-[var(--text-3)]">Best Streak</p>
            </div>
          </div>
        ) : (
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="bg-gradient-to-br from-[var(--brand-blue-strong)] to-[#2B221B] rounded-2xl p-4 text-center border border-[var(--brand-blue)]">
              <p className="text-2xl font-black text-[var(--text-1)] mb-1">-</p>
              <p className="text-xs text-[var(--text-3)]">Verified Tips</p>
            </div>
            <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 rounded-2xl p-4 text-center border border-[var(--status-success)]">
              <p className="text-2xl font-black text-[var(--text-1)] mb-1">-</p>
              <p className="text-xs text-[var(--text-3)]">Accuracy</p>
            </div>
            <div className="bg-gradient-to-br from-orange-500/10 to-red-500/10 rounded-2xl p-4 text-center border border-[var(--status-warning)]">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Flame size={16} className="text-[var(--text-3)]" />
                <p className="text-2xl font-black text-[var(--text-1)]">-</p>
              </div>
              <p className="text-xs text-[var(--text-3)]">Current Streak</p>
            </div>
            <div className="bg-gradient-to-br from-yellow-500/10 to-amber-500/10 rounded-2xl p-4 text-center border border-[var(--status-warning)]">
              <p className="text-2xl font-black text-[var(--text-1)] mb-1">-</p>
              <p className="text-xs text-[var(--text-3)]">Best Streak</p>
            </div>
          </div>
        )}

        {/* Gamification Stats */}
        {userProgress && (
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="bg-gradient-to-br from-[var(--brand-blue-strong)] to-pink-500/10 rounded-2xl p-4 text-center border border-[var(--brand-blue-strong)]">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Zap size={16} className="text-[#6D28D9]" />
                <p className="text-2xl font-black text-[var(--text-1)]">{userProgress.progress.level}</p>
              </div>
              <p className="text-xs text-[var(--text-3)]">Level</p>
            </div>
            <div className="bg-gradient-to-br from-[var(--brand-blue-strong)] to-[#2B221B] rounded-2xl p-4 text-center border border-[var(--brand-blue)]">
              <p className="text-2xl font-black text-[var(--text-1)] mb-1">{userProgress.progress.experience_points}</p>
              <p className="text-xs text-[var(--text-3)]">XP</p>
            </div>
            <div className="bg-gradient-to-br from-yellow-500/10 to-orange-500/10 rounded-2xl p-4 text-center border border-[var(--status-warning)]">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Trophy size={16} className="text-[var(--status-warning)]" />
                <p className="text-2xl font-black text-[var(--text-1)]">{userProgress.achievements.length}</p>
              </div>
              <p className="text-xs text-[var(--text-3)]">Badges</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-[var(--surface-1)] rounded-2xl p-4 text-center border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)]">
            <p className="text-2xl font-black text-[var(--text-1)] mb-1">{userTips.length}</p>
            <p className="text-xs text-[var(--text-3)]">Predictions</p>
          </div>
          <div className="bg-[var(--surface-1)] rounded-2xl p-4 text-center border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)]">
            <p className="text-2xl font-black text-[var(--text-1)] mb-1">{calculateUserAccuracy(userTips)}%</p>
            <p className="text-xs text-[var(--text-3)]">Accuracy</p>
          </div>
          <div className="bg-[var(--surface-1)] rounded-2xl p-4 text-center border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)]">
            <p className="text-2xl font-black text-[var(--text-1)] mb-1">{calculateUserStreak(userTips)}</p>
            <p className="text-xs text-[var(--text-3)]">Best Streak</p>
          </div>
        </div>

        {/* Recent Form */}
        {tipPerformance && tipPerformance.recent_form_tips > 0 && (
          <div className="bg-[var(--surface-1)] rounded-2xl p-4 border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp size={16} className="text-[var(--text-3)]" />
                <span className="text-sm font-bold text-[var(--text-1)]">Recent Form (Last 10)</span>
              </div>
              <span className="text-sm font-bold text-[var(--brand-gold-text)]">
                {tipPerformance.recent_form_correct}/{tipPerformance.recent_form_tips}
              </span>
            </div>
            <div className="flex gap-1.5">
              {Array.from({ length: tipPerformance.recent_form_tips }).map((_, i) => (
                <div
                  key={i}
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${
                    i < tipPerformance.recent_form_correct
                      ? 'bg-[#15803D] text-white border-[var(--status-success)]'
                      : 'bg-[var(--status-danger-soft)] text-[var(--status-danger)] border-[var(--status-danger)]'
                  }`}
                >
                  {i < tipPerformance.recent_form_correct ? '✓' : '✗'}
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      {/* Tabs */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {[
          { key: "overview", label: "Overview" },
          { key: "tips", label: "Tips" },
          { key: "mic", label: "Mic Videos" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-bold transition ${
              activeTab === tab.key
                ? "border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] text-[var(--brand-on-primary)]"
                : "border-[var(--border-1)] bg-[var(--surface-1)] text-[var(--text-2)] hover:border-[var(--border-1)] hover:bg-[var(--surface-1)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <>
          {/* Market Specialization */}
          {tipPerformance && tipPerformance.market_specialization && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-[var(--card-shadow)]"
            >
              <div className="flex items-center gap-2 mb-4">
                <Medal size={20} className="text-[var(--brand-gold-text)]" />
                <h3 className="text-lg font-bold text-[var(--brand-blue-strong)]">Market Specialist</h3>
              </div>
              <div className="bg-[var(--surface-1)] rounded-2xl p-4 border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-[var(--text-1)]">{tipPerformance.market_specialization.market}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-[var(--brand-gold-text)]">
                      {tipPerformance.market_specialization.accuracy}%
                    </span>
                    <span className="text-xs text-[var(--text-3)]">
                      ({tipPerformance.market_specialization.sample_size} tips)
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* League Specialization */}
          {tipPerformance && tipPerformance.league_specialization && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="mb-6 rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-[var(--card-shadow)]"
            >
              <div className="flex items-center gap-2 mb-4">
                <Crown size={20} className="text-[var(--brand-gold-text)]" />
                <h3 className="text-lg font-bold text-[var(--brand-blue-strong)]">League Specialist</h3>
              </div>
              <div className="bg-[var(--surface-1)] rounded-2xl p-4 border-2 border-[var(--card-edge)] shadow-[var(--card-shadow)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold text-[var(--text-1)]">{tipPerformance.league_specialization.league}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-[var(--brand-gold-text)]">
                      {tipPerformance.league_specialization.accuracy}%
                    </span>
                    <span className="text-xs text-[var(--text-3)]">
                      ({tipPerformance.league_specialization.sample_size} tips)
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Verified Badges */}
          {tipPerformance && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="mb-6 rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-[var(--card-shadow)]"
            >
              <div className="flex items-center gap-2 mb-4">
                <Award size={20} className="text-[var(--brand-gold-text)]" />
                <h3 className="text-lg font-bold text-[var(--brand-blue-strong)]">Verified Badges</h3>
              </div>
              <VerifiedBadges performance={tipPerformance} />
            </motion.div>
          )}

          {/* Detailed Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6 rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-[var(--card-shadow)]"
          >
            <div className="flex items-center gap-2 mb-5">
              <Award size={20} className="text-[var(--brand-gold-text)]" />
              <h3 className="text-lg font-bold text-[var(--brand-blue-strong)]">Performance Stats</h3>
            </div>

            {/* Responsive Stats Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:max-w-[1200px] xl:mx-auto">
              {/* Total Tips */}
              <div className="bg-[var(--surface-1)] border border-[var(--border-1)] rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center hover:bg-[var(--surface-1)] transition-all">
                <div className="text-[13px] sm:text-[14px] font-medium text-[var(--text-2)] mb-2 sm:mb-3">Total Tips</div>
                <div className="text-[28px] sm:text-[32px] font-bold text-[var(--text-1)] leading-none">{userTips.length}</div>
              </div>

              {/* Correct Tips */}
              <div className="bg-[var(--surface-1)] border border-[var(--status-success)] rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center hover:bg-[var(--surface-1)] hover:border-[var(--status-success)] transition-all">
                <div className="text-[13px] sm:text-[14px] font-medium text-[var(--text-2)] mb-2 sm:mb-3">Correct Tips</div>
                <div className="text-[28px] sm:text-[32px] font-bold text-[var(--status-success)] leading-none">{userTips.filter((t: any) => t.status === 'CORRECT').length}</div>
              </div>

              {/* Incorrect Tips */}
              <div className="bg-[var(--surface-1)] border border-[var(--status-danger)] rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center hover:bg-[var(--surface-1)] hover:border-[var(--status-danger)] transition-all">
                <div className="text-[13px] sm:text-[14px] font-medium text-[var(--text-2)] mb-2 sm:mb-3">Incorrect Tips</div>
                <div className="text-[28px] sm:text-[32px] font-bold text-[var(--status-danger)] leading-none">{userTips.filter((t: any) => t.status === 'INCORRECT').length}</div>
              </div>

              {/* Void Tips */}
              <div className="bg-[var(--surface-1)] border border-gray-500/30 rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center hover:bg-[var(--surface-1)] hover:border-gray-500/50 transition-all">
                <div className="text-[13px] sm:text-[14px] font-medium text-[var(--text-2)] mb-2 sm:mb-3">Void Tips</div>
                <div className="text-[28px] sm:text-[32px] font-bold text-[var(--text-3)] leading-none">{userTips.filter((t: any) => t.status === 'VOID').length}</div>
              </div>

              {/* Best Streak */}
              <div className="bg-[var(--surface-1)] border border-[var(--status-warning)] rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center hover:bg-[var(--surface-1)] hover:border-[var(--status-warning)] transition-all">
                <div className="text-[13px] sm:text-[14px] font-medium text-[var(--text-2)] mb-2 sm:mb-3">Best Streak</div>
                <div className="text-[28px] sm:text-[32px] font-bold text-[var(--status-warning)] leading-none">{calculateUserStreak(userTips)}</div>
              </div>

              {/* Total Upvotes */}
              <div className="bg-[var(--surface-1)] border border-[var(--brand-blue)] rounded-xl p-4 sm:p-5 flex flex-col items-center justify-center text-center hover:bg-[var(--surface-1)] hover:border-[var(--brand-blue)] transition-all">
                <div className="text-[13px] sm:text-[14px] font-medium text-[var(--text-2)] mb-2 sm:mb-3">Total Upvotes</div>
                <div className="text-[28px] sm:text-[32px] font-bold text-[var(--brand-blue-strong)] leading-none">{userTips.reduce((sum: number, t: any) => sum + (t.upvotes_count || 0), 0)}</div>
              </div>
            </div>
          </motion.div>
        </>
      )}

      {activeTab === "tips" && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="mb-4 flex items-center gap-2">
            <Target size={20} className="text-[var(--brand-gold-text)]" />
            <h3 className="text-lg font-bold text-[var(--brand-blue-strong)]">Tips ({userTipsList.length})</h3>
          </div>

          {userTipsList.length === 0 ? (
            <div className="rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-8 text-center shadow-[var(--card-shadow)]">
              <div className="w-20 h-20 rounded-full bg-[var(--surface-1)] flex items-center justify-center mx-auto mb-4">
                <Target size={40} className="text-[var(--text-3)]" />
              </div>
              <h3 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">Hakuna Tips Bado</h3>
              <p className="text-sm text-[var(--text-3)]">
                Mtumiaji huyu hajapost tips yoyote.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {userTipsList.map((tip) => (
                <TipCard key={tip.id} tip={tip} />
              ))}
            </div>
          )}
        </motion.div>
      )}

      {activeTab === "mic" && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="mb-4 flex items-center gap-2">
            <Film size={20} className="text-[var(--brand-gold-text)]" />
            <h3 className="text-lg font-bold text-[var(--brand-blue-strong)]">Video za Mic</h3>
            <span className="text-sm text-[var(--text-3)]">({micCount})</span>
          </div>

          {micReactions.length === 0 ? (
            <div className="rounded-[28px] border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-8 text-center shadow-[var(--card-shadow)]">
              <div className="w-20 h-20 rounded-full bg-[var(--surface-1)] flex items-center justify-center mx-auto mb-4">
                <Film size={40} className="text-[var(--text-3)]" />
              </div>
              <h3 className="text-xl font-bold text-[var(--brand-blue-strong)] mb-2">Hakuna Video Bado</h3>
              <p className="text-sm text-[var(--text-3)]">
                Mtumiaji huyu hajapost video yoyote kwenye Mic.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {micReactions.map((reaction: MicReaction) => (
                <div key={reaction.id} className="bg-gradient-to-br from-[var(--surface-1)] to-[var(--surface-1)] rounded-3xl overflow-hidden border border-[var(--border-1)]">
                  <div className="relative aspect-video bg-black">
                    {reaction.video_url && (
                      <video
                        src={reaction.video_url}
                        className="w-full h-full object-cover"
                        controls
                      />
                    )}
                    <div className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-sm">
                      <span className="text-xs font-bold text-[var(--text-1)]">
                        {reaction.duration_seconds}s
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center gap-4 mb-3">
                      <div className="flex items-center gap-1.5">
                        <Heart size={16} className="text-red-500" />
                        <span className="text-sm font-bold text-[var(--text-1)]">{reaction.vote_count}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Eye size={16} className="text-[var(--brand-blue-strong)]" />
                        <span className="text-sm text-[var(--text-2)]">Views</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-3)]">
                      <Calendar size={14} />
                      <span>{new Date(reaction.created_at).toLocaleDateString('sw-KE')}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}
      </div>
    </div>
  );
}