"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { motion, useDragControls, useMotionValue } from "framer-motion";

const DEFAULT_STORAGE_KEY = "bashiri:floating-actions-position:v1";
const EDGE_PADDING = 8;
const STACK_HEIGHT = 88;

type Position = { left: number; top: number };

function getDefaultPosition(defaultCorner: "left" | "right"): Position {
  return {
    left: defaultCorner === "right" ? Math.max(EDGE_PADDING, window.innerWidth - 56) : 16,
    top: Math.max(EDGE_PADDING, window.innerHeight - (defaultCorner === "right" ? (window.innerWidth >= 640 ? 56 : 128) : 168)),
  };
}

interface DraggableFloatingActionsProps {
  children: ReactNode;
  storageKey?: string;
  defaultCorner?: "left" | "right";
  ariaLabel?: string;
  dragHandleSelector?: string;
}

export function DraggableFloatingActions({
  children,
  storageKey = DEFAULT_STORAGE_KEY,
  defaultCorner = "left",
  ariaLabel = "Vitufe vinavyohamishika. Tumia mishale kusogeza; Home kurudisha nafasi ya mwanzo.",
  dragHandleSelector,
}: DraggableFloatingActionsProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const previousWidthRef = useRef<number | null>(null);
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const dragControls = useDragControls();
  const [position, setPosition] = useState<Position | null>(null);

  const clampPosition = useCallback((next: Position): Position => {
    const width = actionsRef.current?.offsetWidth ?? 48;
    const height = actionsRef.current?.offsetHeight ?? STACK_HEIGHT;
    return {
      left: Math.min(Math.max(EDGE_PADDING, next.left), Math.max(EDGE_PADDING, window.innerWidth - width - EDGE_PADDING)),
      top: Math.min(Math.max(EDGE_PADDING, next.top), Math.max(EDGE_PADDING, window.innerHeight - height - EDGE_PADDING)),
    };
  }, []);

  const savePosition = useCallback((next: Position) => {
    const clamped = clampPosition(next);
    setPosition(clamped);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(clamped));
    } catch {
      // The current screen position still works when storage is unavailable.
    }
  }, [clampPosition, storageKey]);

  useEffect(() => {
    let initial = getDefaultPosition(defaultCorner);
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Number.isFinite(parsed.left) && Number.isFinite(parsed.top)) {
          initial = { left: parsed.left, top: parsed.top };
        }
      }
    } catch {
      // Ignore invalid or unavailable local storage and use the default spot.
    }
    setPosition(clampPosition(initial));
  }, [clampPosition, defaultCorner, storageKey]);

  useEffect(() => {
    const handleResize = () => {
      setPosition((current) => {
        if (!current) return current;
        const clamped = clampPosition(current);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(clamped));
        } catch {
          // The current screen position still works when storage is unavailable.
        }
        return clamped;
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [clampPosition, storageKey]);

  useEffect(() => {
    const element = actionsRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    previousWidthRef.current = element.offsetWidth;
    const observer = new ResizeObserver(() => {
      setPosition((current) => {
        if (!current) return current;
        const previousWidth = previousWidthRef.current ?? element.offsetWidth;
        const nextWidth = element.offsetWidth;
        const wasRightAligned = window.innerWidth - (current.left + previousWidth) <= 32;
        previousWidthRef.current = nextWidth;
        const resizedPosition = wasRightAligned
          ? { ...current, left: window.innerWidth - nextWidth - EDGE_PADDING }
          : current;
        const clamped = clampPosition(resizedPosition);
        if (clamped.left !== current.left || clamped.top !== current.top) {
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(clamped));
          } catch {
            // The current screen position still works when storage is unavailable.
          }
        }
        return clamped.left === current.left && clamped.top === current.top ? current : clamped;
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [clampPosition, position, storageKey]);

  const moveWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!position) return;
    const step = event.shiftKey ? 40 : 16;
    const offsets: Record<string, Position> = {
      ArrowLeft: { left: -step, top: 0 },
      ArrowRight: { left: step, top: 0 },
      ArrowUp: { left: 0, top: -step },
      ArrowDown: { left: 0, top: step },
    };
    const offset = offsets[event.key];
    if (offset) {
      event.preventDefault();
      savePosition({ left: position.left + offset.left, top: position.top + offset.top });
    } else if (event.key === "Home") {
      event.preventDefault();
      savePosition(getDefaultPosition(defaultCorner));
    }
  };

  if (!position) return null;

  return (
    <div ref={viewportRef} className="pointer-events-none fixed inset-0 z-40">
      <motion.div
        ref={actionsRef}
        drag
        dragControls={dragControls}
        dragListener={!dragHandleSelector}
        dragConstraints={viewportRef}
        dragElastic={0.04}
        dragMomentum={false}
        onDragEnd={() => {
          const rect = actionsRef.current?.getBoundingClientRect();
          if (rect) {
            const finalPosition = { left: rect.left, top: rect.top };
            dragX.set(0);
            dragY.set(0);
            savePosition(finalPosition);
          }
        }}
        onKeyDown={moveWithKeyboard}
        onPointerDownCapture={(event) => {
          if (dragHandleSelector && event.target instanceof Element && event.target.closest(dragHandleSelector)) {
            dragControls.start(event);
          }
        }}
        tabIndex={0}
        role="group"
        aria-label={ariaLabel}
        whileDrag={{ cursor: "grabbing" }}
        className={`pointer-events-auto absolute flex ${dragHandleSelector ? "touch-auto" : "touch-none"} cursor-grab flex-col gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-highlight)]`}
        style={{ left: position.left, top: position.top, x: dragX, y: dragY }}
      >
        {children}
      </motion.div>
    </div>
  );
}
