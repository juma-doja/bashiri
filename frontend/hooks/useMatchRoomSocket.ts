"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useAuthStore } from "@/stores/auth.store";
import type { RoomMessage } from "@/lib/api/matchroom";

interface WSMessage {
  type: "message" | "presence" | "error";
  message?: RoomMessage;
  action?: "join" | "leave";
  username?: string;
  detail?: string;
}

const WS_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api")
  .replace("http://", "ws://")
  .replace("https://", "wss://")
  .replace("/api", "");

export function useMatchRoomSocket(matchId: number, initialMessages: RoomMessage[] = []) {
  const [messages, setMessages] = useState<RoomMessage[]>(() => initialMessages);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const isUnmountingRef = useRef(false);
  const connectRef = useRef<(() => void) | null>(null);
  const access = useAuthStore((s) => s.access);

  const mergeMessages = useCallback((existing: RoomMessage[], incoming: RoomMessage[]) => {
    const byId = new Map<string, RoomMessage>();
    for (const message of [...existing, ...incoming]) {
      if (!message?.id) continue;
      byId.set(String(message.id), message);
    }
    return Array.from(byId.values()).sort((a, b) => {
      const aTime = new Date(a.created_at || 0).getTime();
      const bTime = new Date(b.created_at || 0).getTime();
      return aTime - bTime;
    });
  }, []);

  const connect = useCallback(() => {
    if (!access || isUnmountingRef.current) return;

    // Close any existing connection before opening a new one (Strict Mode safety)
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Connection might already be closed, ignore
      }
      wsRef.current = null;
    }

    const ws = new WebSocket(`${WS_BASE_URL}/ws/match/${matchId}/room/?token=${access}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError(""); // Clear error state on successful connection
      reconnectAttempts.current = 0;
    };

    ws.onmessage = (event) => {
      const data: WSMessage = JSON.parse(event.data);
      const incomingMessage = data.message;
      if (data.type === "message" && incomingMessage) {
        setMessages((prev) => {
          const exists = prev.some((message) => String(message.id) === String(incomingMessage.id));
          if (exists) return prev;
          return mergeMessages(prev, [incomingMessage]);
        });
      } else if (data.type === "error") {
        setError(data.detail || "Hitilafu imetokea.");
      }
    };

    ws.onclose = (event) => {
      setConnected(false);

      // Don't reconnect if this was a normal closure (code 1000) or if we're unmounting
      if (event.code === 1000 || isUnmountingRef.current) {
        return;
      }

      // Reconnect logic — muhimu kwa mtandao wa simu unaokatika mara kwa mara
      if (reconnectAttempts.current < 5) {
        const delay = Math.min(1000 * 2 ** reconnectAttempts.current, 10000);
        reconnectAttempts.current += 1;
        setTimeout(() => {
          if (!isUnmountingRef.current && connectRef.current) {
            connectRef.current();
          }
        }, delay);
      }
    };

    ws.onerror = () => {
      setError("Imeshindwa kuunganisha na Match Room.");
    };
  }, [matchId, access, mergeMessages]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    isUnmountingRef.current = false;
    connect();
    
    return () => {
      isUnmountingRef.current = true;
      wsRef.current?.close();
    };
  }, [connect]);

  function sendMessage(content: string): boolean {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ content }));
      return true;
    }
    return false;
  }

  return { messages, connected, error, sendMessage };
}