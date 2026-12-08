"use client";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Home, CalendarDays, BarChart3, Trophy, Plus, Clapperboard, UsersRound } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useEffect, useState, useRef } from "react";

const NAV_ITEMS = [
  { href: "/home", icon: Home, label: "Home" },
  { href: "/reels", icon: Clapperboard, label: "Reels" },
  { href: "/matches", icon: CalendarDays, label: "Matches" },
  { href: "/bashiri-pick-analytics", icon: BarChart3, label: "Analytics" },
  { href: "/leagues", icon: UsersRound, label: "Leagues" },
];

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { requireAuth } = useRequireAuth();

  // Premium hide/show behavior
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isScrolling = useRef(false);

  useEffect(() => {
    let lastKnownScrollY = window.scrollY;
    const scrollThreshold = 10; // Minimum scroll distance to trigger
    const scrollDelay = 100; // Delay to prevent rapid toggling

    const handleScroll = () => {
      if (isScrolling.current) return;
      isScrolling.current = true;

      requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const scrollDelta = Math.abs(currentScrollY - lastKnownScrollY);

        // Only trigger if scroll exceeds threshold
        if (scrollDelta > scrollThreshold) {
          const isScrollingDown = currentScrollY > lastKnownScrollY;

          if (isScrollingDown && isVisible) {
            // Scrolling down - hide nav
            setIsVisible(false);
          } else if (!isScrollingDown && !isVisible) {
            // Scrolling up - show nav
            setIsVisible(true);
          }

          lastKnownScrollY = currentScrollY;
        }

        isScrolling.current = false;
      });
    };

    // Debounced scroll handler to prevent rapid toggling
    const debouncedScroll = () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = setTimeout(handleScroll, scrollDelay);
    };

    window.addEventListener("scroll", debouncedScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", debouncedScroll);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, [isVisible]);

  const vibrate = () => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(12);
    }
  };

  function navigate(item: any) {
    if (item.requiresAuth && !requireAuth("Fungua Profile yako — jisajili kwa dakika chache!")) return;
    router.push(item.href);
  }

  function NavButton({ item }: { item: any }) {
    const isActive = pathname.startsWith(item.href);
    const Icon = item.icon;
    return (
      <motion.button
        onClick={() => navigate(item)}
        onTouchStart={vibrate}
        className="flex min-h-11 flex-1 flex-col items-center justify-center gap-1 transition-all duration-200"
        aria-current={isActive ? "page" : undefined}
        style={isActive ? {
          marginTop: "-24px",
        } : {
          marginTop: "0",
        }}
        whileTap={{ scale: 0.92 }}
        whileHover={isActive ? { scale: 1.05 } : { scale: 1.05 }}
      >
        <div
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all duration-200"
          style={isActive ? {
            background: "var(--brand-highlight)",
            border: "3px solid var(--brand-charcoal)",
            boxShadow: "0 4px 12px rgba(32,33,31,0.16)",
          } : {
            background: "transparent",
            border: "3px solid transparent",
          }}
        >
          <Icon size={isActive ? 24 : 20} strokeWidth={isActive ? 2.5 : 2} style={{ color: isActive ? "var(--brand-charcoal)" : "var(--text-3)" }} />
        </div>
        <span
          className="text-[8px] font-medium tracking-wide transition-all duration-200 sm:text-[10px]"
          style={{
            color: isActive ? "var(--brand-blue-strong)" : "var(--text-3)",
          }}
        >
          {item.label}
        </span>
      </motion.button>
    );
  }

  return (
    <motion.nav
      className="fixed bottom-4 left-0 right-0 z-30 px-2 pb-safe sm:px-4"
      initial={{ y: 0 }}
      animate={{ y: isVisible ? 0 : 100 }}
      transition={{
        duration: 0.25,
        ease: [0.4, 0, 0.2, 1], // Smooth cubic-bezier easing
      }}
      style={{
        willChange: "transform", // GPU acceleration hint
      }}
    >
      <div
        className="mx-auto max-w-lg rounded-[28px]"
        style={{
          background: "var(--surface-nav)",
          border: "1px solid var(--border-1)",
          boxShadow: "0 10px 32px rgba(32,33,31,0.14)",
          backdropFilter: "blur(16px)",
        }}
      >
        <div className="flex items-center gap-0 px-1 py-2 sm:px-3">
          {NAV_ITEMS.slice(0, 2).map((item) => (
            <NavButton key={item.href} item={item} />
          ))}

          <motion.button
            onClick={() => {
              if (typeof navigator !== "undefined" && "vibrate" in navigator) {
                navigator.vibrate(12);
              }
              router.push("/create");
            }}
            onTouchStart={vibrate}
            className="mx-1 flex min-h-11 shrink-0 flex-col items-center justify-center gap-1 transition-all duration-200 sm:mx-2"
            aria-current={pathname.startsWith("/create") ? "page" : undefined}
            style={pathname.startsWith("/create") ? {
              marginTop: "-24px",
            } : {
              marginTop: "0",
            }}
            whileTap={{ scale: 0.92 }}
            whileHover={{ scale: 1.05 }}
            aria-label="Unda ubashiri mpya"
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full transition-all duration-200 sm:h-14 sm:w-14"
              style={pathname.startsWith("/create") ? {
                background: "var(--brand-highlight)",
                border: "3px solid var(--brand-charcoal)",
                boxShadow: "0 4px 12px rgba(32,33,31,0.16)",
              } : {
                background: "transparent",
                border: "3px solid transparent",
              }}
            >
              <Plus size={pathname.startsWith("/create") ? 24 : 20} strokeWidth={pathname.startsWith("/create") ? 2.5 : 2} style={{ color: pathname.startsWith("/create") ? "var(--brand-charcoal)" : "var(--text-3)" }} />
            </div>
            <span
              className="text-[8px] font-medium tracking-wide transition-all duration-200 sm:text-[10px]"
              style={{
                color: pathname.startsWith("/create") ? "var(--brand-blue-strong)" : "var(--text-3)",
              }}
            >
              Create
            </span>
          </motion.button>

          {NAV_ITEMS.slice(2).map((item) => (
            <NavButton key={item.href} item={item} />
          ))}
        </div>
      </div>
    </motion.nav>
  );
}