"use client";
import { create } from "zustand";

interface BackendState {
  isDown: boolean;
  lastCheckedAt: number | null;
  setBackendDown: (down: boolean) => void;
}

export const useBackendStore = create<BackendState>()((set) => ({
  isDown: false,
  lastCheckedAt: null,
  setBackendDown: (down) =>
    set((state) => ({
      isDown: down,
      lastCheckedAt: down ? state.lastCheckedAt : Date.now(),
    })),
}));
