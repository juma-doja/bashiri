"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Clock3, Send, Smile, MessageCircle } from "lucide-react";
import { DerbyThemeProvider } from "@/components/match-hub/DerbyThemeProvider";
import { MatchHubTabs } from "@/components/match-hub/MatchHubTabs";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useMatchRoomSocket } from "@/hooks/useMatchRoomSocket";
import { getRoomHistory, type RoomMessage, type RoomState } from "@/lib/api/matchroom";
import { saveReturnTo } from "@/lib/return-to";
import { useAuthStore } from "@/stores/auth.store";

const MESSAGE_EMOJIS = ["⚽", "🔥", "👏", "😂", "❤️", "👍"];

function isRoomState(value: unknown): value is RoomState {
  return value === "upcoming" || value === "watch_party" || value === "live" || value === "closed";
}

function getCountdown(target?: string): string {
  if (!target) return "00:00:00";

  const targetTime = new Date(target).getTime();
  if (!Number.isFinite(targetTime)) return "00:00:00";

  const diff = targetTime - Date.now();
  if (diff <= 0) return "00:00:00";

  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getInitials(username: string): string {
  const parts = username.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function RoomMessageBubble({ message, isOwnMessage }: { message: RoomMessage; isOwnMessage: boolean }) {
  const createdAt = new Date(message.created_at);
  const timeLabel = Number.isFinite(createdAt.getTime())
    ? createdAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : "";

  return (
    <div className={`flex items-end gap-2 ${isOwnMessage ? "justify-end" : "justify-start"}`}>
      {!isOwnMessage && (
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-blue-strong)] text-[11px] font-black text-white"
        >
          {getInitials(message.username)}
        </div>
      )}
      <article
        className={`max-w-[85%] rounded-[22px] border px-3.5 py-2.5 shadow-sm ${
          isOwnMessage
            ? "border-[var(--brand-blue-strong)] bg-[var(--brand-blue-strong)] text-white"
            : "border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-1)]"
        }`}
      >
        <div className="mb-1 flex items-center justify-between gap-3">
          <span className={`truncate text-[11px] font-bold ${isOwnMessage ? "text-white/80" : "text-[var(--brand-blue-strong)]"}`}>
            @{message.username}
          </span>
          {timeLabel && (
            <time
              dateTime={message.created_at}
              className={`shrink-0 text-[10px] ${isOwnMessage ? "text-white/70" : "text-[var(--text-3)]"}`}
            >
              {timeLabel}
            </time>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
      </article>
    </div>
  );
}

export default function MatchRoomPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = Number(params.matchId);
  const validMatchId = Number.isSafeInteger(matchId) && matchId > 0;
  const currentUserName = useAuthStore((state) => state.user?.username);

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [initialMessages, setInitialMessages] = useState<RoomMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [kickoffAt, setKickoffAt] = useState("");
  const [countdown, setCountdown] = useState("00:00:00");

  useEffect(() => {
    let cancelled = false;

    async function loadRoom() {
      setLoading(true);
      setLoadError(null);
      setRoomState(null);
      setInitialMessages([]);
      setKickoffAt("");

      if (!validMatchId) {
        setLoadError("Kitambulisho cha mechi si sahihi.");
        setLoading(false);
        return;
      }

      try {
        const data = await getRoomHistory(matchId);
        if (!isRoomState(data.room_state) || !Array.isArray(data.messages)) {
          throw new Error("Taarifa za Match Room hazipo katika muundo unaotarajiwa.");
        }

        if (cancelled) return;
        setRoomState(data.room_state);
        setInitialMessages(data.messages);
        setKickoffAt(data.kickoff_at ?? "");
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Imeshindwa kupakia Match Room.");
        }
        console.error("Failed to load match room:", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadRoom();
    return () => {
      cancelled = true;
    };
  }, [matchId, retryKey, validMatchId]);

  useEffect(() => {
    if (!kickoffAt) return;

    const updateCountdown = () => setCountdown(getCountdown(kickoffAt));
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [kickoffAt]);

  const roomTitle = roomState === "watch_party" ? "Watch Party" : "Match Room";
  const statusLabel = roomState === "closed" ? "Imefungwa" : roomState === "live" ? "LIVE" : roomState === "upcoming" ? "Inakuja" : "Watch Party";
  const statusColor = roomState === "live"
    ? "var(--status-success)"
    : roomState === "upcoming"
      ? "var(--status-warning)"
      : "var(--status-info)";
  const statusSurface = roomState === "live"
    ? "var(--status-success-soft)"
    : roomState === "upcoming"
      ? "var(--status-warning-soft)"
      : "var(--status-info-soft)";

  if (loading) {
    return (
      <main className="create-flow-page min-h-dvh px-4 pt-safe pt-6 sm:px-5">
        <div className="mx-auto mt-10 max-w-3xl rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] p-6 text-center shadow-[var(--card-shadow)]">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[var(--brand-blue-soft)] border-t-[var(--brand-blue)]" />
          <p role="status" className="mt-4 text-sm font-semibold text-[var(--text-1)]">Inapakia Match Room...</p>
        </div>
      </main>
    );
  }

  if (loadError || !roomState) {
    return (
      <main className="create-flow-page flex min-h-dvh items-center justify-center px-4 pt-safe sm:px-5">
        <div className="w-full max-w-lg rounded-2xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-5 text-center">
          <p role="alert" className="text-sm text-[var(--status-danger)]">
            {loadError ?? "Taarifa za Match Room hazipatikani."}
          </p>
          {validMatchId ? (
            <button
              type="button"
              onClick={() => setRetryKey((value) => value + 1)}
              className="mt-4 min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-sm font-bold text-white"
            >
              Jaribu tena
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.back()}
              className="mt-4 min-h-11 rounded-xl bg-[var(--brand-blue)] px-4 py-2 text-sm font-bold text-white"
            >
              Rudi nyuma
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <DerbyThemeProvider matchId={matchId}>
      <main
        className="create-flow-page flex h-dvh flex-col overflow-hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <header className="mx-auto w-full max-w-3xl px-4 pt-safe pt-4 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => router.back()}
                aria-label="Rudi nyuma"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-2)] bg-[var(--surface-1)] text-[var(--text-2)] transition-colors hover:bg-[var(--surface-2)]"
              >
                <ArrowLeft size={20} />
              </button>
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-blue-strong)] text-white">
                  <MessageCircle size={18} />
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-base font-black text-[var(--brand-charcoal)] sm:text-lg">{roomTitle}</h1>
                  {(roomState === "watch_party" || roomState === "upcoming") && kickoffAt && (
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[var(--text-2)]">
                      <Clock3 size={12} />
                      Inaanza baada ya {countdown}
                    </p>
                  )}
                </div>
              </div>
            </div>
            <span
              className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-bold sm:text-xs"
              style={{ background: statusSurface, color: statusColor }}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: statusColor }} />
              {statusLabel}
            </span>
          </div>
          {(roomState === "watch_party" || roomState === "live") && (
            <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[var(--border-2)] bg-[var(--surface-1)] px-3 py-2.5">
              <Clock3 size={14} className="shrink-0 text-[var(--brand-blue)]" />
              <p className="text-[11px] font-medium text-[var(--text-2)]">
                Shiriki maoni kuhusu mechi kwa heshima.
              </p>
            </div>
          )}
        </header>

        <div className="mx-auto w-full max-w-3xl">
          <MatchHubTabs matchId={matchId} active="room" />
        </div>

        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-4 sm:px-5">
          {roomState === "upcoming" ? (
            <section className="my-auto rounded-3xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] px-5 py-8 text-center shadow-[var(--card-shadow)]">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-blue-strong)] text-white">
                <Clock3 size={22} />
              </div>
              <h2 className="text-lg font-black text-[var(--brand-blue-strong)]">Watch Party bado haijafunguliwa</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--text-2)]">
                Rudi karibu na muda wa mechi ili ujiunge na mazungumzo ya mashabiki.
              </p>
            </section>
          ) : roomState === "closed" ? (
            <section className="flex min-h-0 flex-1 flex-col py-2">
              <div className="mb-3 rounded-xl border border-[var(--status-info)] bg-[var(--status-info-soft)] px-3 py-2">
                <p className="text-sm font-semibold text-[var(--status-info)]">Mechi imekwisha. Historia inapatikana kwa kusoma tu.</p>
              </div>
              <div
                aria-label="Historia ya mazungumzo"
                className="min-h-0 flex-1 space-y-3 overflow-y-auto py-3"
              >
                {initialMessages.length > 0 ? (
                  initialMessages.map((message) => (
                    <RoomMessageBubble
                      key={message.id}
                      message={message}
                      isOwnMessage={Boolean(currentUserName && message.username === currentUserName)}
                    />
                  ))
                ) : (
                  <p className="rounded-2xl border-2 border-[var(--card-edge)] bg-[var(--surface-1)] px-4 py-6 text-center text-sm text-[var(--text-2)] shadow-[var(--card-shadow)]">
                    Hakuna ujumbe wa historia bado.
                  </p>
                )}
              </div>
            </section>
          ) : (
            <ActiveRoomChat key={matchId} matchId={matchId} initialMessages={initialMessages} />
          )}
        </div>
      </main>
    </DerbyThemeProvider>
  );
}

function ActiveRoomChat({ matchId, initialMessages }: { matchId: number; initialMessages: RoomMessage[] }) {
  const { requireAuth, isAuthed } = useRequireAuth();
  const currentUserName = useAuthStore((state) => state.user?.username);
  const [input, setInput] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [showNewMessages, setShowNewMessages] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const messageListRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const { messages, connected, error: socketError, sendMessage } = useMatchRoomSocket(matchId, initialMessages);

  function scrollToBottom() {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: "smooth" });
  }

  useEffect(() => {
    const node = messageListRef.current;
    if (!node) return;

    const handleScroll = () => {
      const nearBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
      shouldAutoScrollRef.current = nearBottom;
      if (nearBottom) setShowNewMessages(false);
    };

    node.addEventListener("scroll", handleScroll);
    handleScroll();
    return () => node.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      scrollToBottom();
      setShowNewMessages(false);
    } else {
      setShowNewMessages(true);
    }
  }, [messages]);

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = input.trim();
    if (!content || !requireAuth("Jiunge na mazungumzo — jisajili kwa sekunde chache!")) return;

    if (!sendMessage(content)) {
      setSendError("Ujumbe haujatumwa bado. Subiri room iunganishwe kisha ujaribu tena.");
      return;
    }

    shouldAutoScrollRef.current = true;
    setShowNewMessages(false);
    setSendError(null);
    setShowEmojiPicker(false);
    setInput("");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-3)]">Shiriki maoni kuhusu mechi kwa heshima.</p>
        {!isAuthed ? (
          <Link
            href="/login?tab=register"
            onClick={() => saveReturnTo(`${window.location.pathname}${window.location.search}`)}
            className="text-xs font-bold text-[var(--brand-blue)] underline decoration-[var(--brand-blue-soft)] underline-offset-2"
          >
            Ingia kujiunga
          </Link>
        ) : (
          <span className={`text-xs font-semibold ${connected ? "text-[var(--status-success)]" : "text-[var(--status-warning)]"}`}>
            {connected ? "Imeunganishwa" : "Inaunganisha"}
          </span>
        )}
      </div>
      {(socketError || sendError) && (
        <p role="alert" className="mb-2 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] px-3 py-2 text-sm text-[var(--status-danger)]">
          {sendError || socketError}
        </p>
      )}
      <div className="relative min-h-0 flex-1">
        <div ref={messageListRef} aria-label="Mazungumzo ya mechi" className="h-full space-y-3 overflow-y-auto py-4">
          {messages.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-[var(--card-edge)] bg-[var(--surface-1)] px-4 py-8 text-center text-sm text-[var(--text-2)] shadow-[var(--card-shadow)]">
              Hakuna ujumbe bado. Anzisha mazungumzo ya mechi.
            </div>
          ) : (
            messages.map((message) => (
              <RoomMessageBubble
                key={message.id}
                message={message}
                isOwnMessage={Boolean(currentUserName && message.username === currentUserName)}
              />
            ))
          )}
        </div>
        {showNewMessages && (
          <button
            type="button"
            onClick={() => {
              shouldAutoScrollRef.current = true;
              setShowNewMessages(false);
              scrollToBottom();
            }}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[var(--brand-blue)] bg-[var(--brand-blue)] px-4 py-2 text-xs font-bold text-white shadow-lg"
          >
            Ujumbe mpya ↓
          </button>
        )}
      </div>

      <div className="relative shrink-0 border-t border-[var(--border-2)] py-3">
        {showEmojiPicker && (
          <div
            id="room-emoji-picker"
            className="absolute bottom-full left-0 z-10 mb-2 flex gap-1 rounded-2xl border border-[var(--border-2)] bg-[var(--surface-1)] p-2 shadow-[var(--shadow-surface)]"
            aria-label="Chagua emoji"
          >
            {MESSAGE_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`Ongeza emoji ${emoji}`}
                onClick={() => {
                  setInput((value) => `${value}${emoji}`);
                  setShowEmojiPicker(false);
                  inputRef.current?.focus();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-xl transition-colors hover:bg-[var(--surface-2)]"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={handleSend} className="flex items-center gap-2 rounded-[24px] border border-[var(--border-2)] bg-[var(--surface-1)] p-2 shadow-sm">
          <button
            type="button"
            aria-label="Emoji"
            aria-expanded={showEmojiPicker}
            aria-controls="room-emoji-picker"
            onClick={() => setShowEmojiPicker((value) => !value)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-2)] bg-[var(--surface-2)] text-[var(--brand-blue)]"
          >
            <Smile size={18} />
          </button>
          <input
            ref={inputRef}
            aria-label="Ujumbe wako"
            className="h-11 min-w-0 flex-1 rounded-xl border-0 bg-transparent px-2 text-sm text-[var(--text-1)] outline-none placeholder:text-[var(--text-3)]"
            placeholder={isAuthed ? "Andika ujumbe..." : "Ingia kutuma ujumbe..."}
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setSendError(null);
            }}
            maxLength={200}
          />
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Tuma ujumbe"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-blue-strong)] text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
