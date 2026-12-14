"use client";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { BottomNav } from "@/components/navigation/BottomNav";
import { AuthRequiredSheet } from "@/components/auth/AuthRequiredSheet";
import { PWAInstallProvider } from "@/components/pwa/PWAInstallProvider";
import { InstallPromptSheet } from "@/components/pwa/InstallPromptSheet";
import { CommandPaletteProvider } from "@/components/pulse/CommandPaletteProvider";
import { FloatingWhatsAppButton } from "@/components/contact/FloatingWhatsAppButton";
import { FloatingReviewButton } from "@/components/review/FloatingReviewButton";
import { DraggableFloatingActions } from "@/components/navigation/DraggableFloatingActions";
import { useAuthStore } from "@/stores/auth.store";
import { getMe } from "@/lib/api/auth";
import { shouldShowOnboarding } from "@/lib/auth/onboarding";
import { MusicPlayerProvider } from "@/components/music/MusicPlayerProvider";
import { ResultRecapProvider } from "@/components/feed/ResultRecapProvider";

function MainLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const access = useAuthStore((s) => s.access);
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const isUserLoading = useAuthStore((s) => s.isUserLoading);
  const setUser = useAuthStore((s) => s.setUser);
  const setUserLoading = useAuthStore((s) => s.setUserLoading);
  const isAIPage = pathname === "/ai";
  const isHighConfidencePage = pathname === "/high-confidence";
  const isMatchesPage = pathname === "/matches";
  const isTicketPage = pathname === "/saved-markets";
  const isCreateFlow = pathname === "/create" || pathname.startsWith("/create/");
  const isMicFullMode = pathname.includes("/mic") && searchParams.get("mode") === "full";
  const isMatchRoomPage = /^\/match\/[^/]+\/room$/.test(pathname);
  const shouldHideBottomNav = isAIPage || isMicFullMode || isMatchRoomPage;
  useEffect(() => {
    if (!hasHydrated) return;
    if (!access) {
      setUserLoading(false);
      return;
    }

    let active = true;
    setUserLoading(true);
    getMe()
      .then((freshUser) => {
        if (active && freshUser) setUser(freshUser);
      })
      .catch(() => {
        // Backend haipo / token mbaya — usivunje layout nzima;
        // BackendStatusOverlay itamshughulikia user.
      })
      .finally(() => {
        if (active) setUserLoading(false);
      });

    return () => {
      active = false;
    };
  }, [access, hasHydrated, setUser, setUserLoading]);

  useEffect(() => {
    if (shouldShowOnboarding(user, {
      hasHydrated,
      isUserLoading,
      isAuthenticated: !!access,
    })) {
      router.push("/onboarding");
    }
  }, [access, hasHydrated, isUserLoading, pathname, router, user]);

  if (!hasHydrated || (access && (isUserLoading || !user))) {
    return (
      <div className="min-h-dvh bg-background pb-24" aria-label="Inapakia">
        <div className="mx-auto w-full max-w-3xl animate-pulse px-4 pt-8 sm:px-6">
          <div className="mb-6 h-8 w-40 rounded-xl bg-[var(--surface-2)]" />
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-24 rounded-3xl border border-[var(--border-1)] bg-[var(--surface-1)]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <PWAInstallProvider>
      <MusicPlayerProvider>
        <div className={`min-h-dvh bg-background ${shouldHideBottomNav ? 'pb-0' : 'pb-24'} ${isMatchesPage ? "matches-layout" : isCreateFlow ? "create-layout" : ""}`}>
          {children}
          {!shouldHideBottomNav && <BottomNav />}
          <AuthRequiredSheet />
          <InstallPromptSheet />
          <CommandPaletteProvider />
          {!isAIPage && !isHighConfidencePage && !isMicFullMode && !isMatchRoomPage && !isTicketPage && (
            <DraggableFloatingActions>
              <FloatingReviewButton onClick={() => router.push("/review")} />
              <FloatingWhatsAppButton />
            </DraggableFloatingActions>
          )}
          <ResultRecapProvider />
        </div>
      </MusicPlayerProvider>
    </PWAInstallProvider>
  );
}

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background pb-20" />}>
      <MainLayoutContent>{children}</MainLayoutContent>
    </Suspense>
  );
}
