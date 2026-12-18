import React, {useCallback, useEffect, useRef, useState} from 'react';
import {BankAvatarBadge} from './OPayLogo';

export interface PushAlertData {
  id: string;
  title: string;
  body: string;
  bank: string;
  bankLogo?: string | null;
  transactionId?: string;
}

export type SwipeDismissDirection = 'left' | 'right' | 'up' | null;

export function evaluateBannerSwipeDismiss(
  deltaX: number,
  deltaY: number,
  velocityX = 0,
  velocityY = 0
): SwipeDismissDirection {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  if (absX >= 56 && absX >= absY) {
    return deltaX < 0 ? 'left' : 'right';
  }
  if (Math.abs(velocityX) >= 0.45 && absX >= absY && absX >= 20) {
    return deltaX < 0 ? 'left' : 'right';
  }
  if (deltaY <= -36 || (velocityY <= -0.4 && deltaY <= -16)) {
    return 'up';
  }
  return null;
}

interface PushAlertBannerProps {
  alert: PushAlertData | null;
  onDismiss: () => void;
  onTap?: (alert: PushAlertData) => void;
  durationMs?: number;
}

export const PushAlertBanner: React.FC<PushAlertBannerProps> = ({
  alert,
  onDismiss,
  onTap,
  durationMs = 9000,
}) => {
  const [entered, setEntered] = useState(false);
  const [offset, setOffset] = useState({x: 0, y: 0});
  const [isDragging, setIsDragging] = useState(false);
  const [exitDir, setExitDir] = useState<SwipeDismissDirection>(null);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const dragStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    pointerId: number | null;
    moved: boolean;
  } | null>(null);
  const dismissTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitCleanupRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoTimer = useCallback(() => {
    if (dismissTimeoutRef.current) {
      clearTimeout(dismissTimeoutRef.current);
      dismissTimeoutRef.current = null;
    }
  }, []);

  const triggerAnimatedDismiss = useCallback(
    (dir: SwipeDismissDirection = 'up') => {
      clearAutoTimer();
      setIsDragging(false);
      setExitDir(dir);
      if (exitCleanupRef.current) clearTimeout(exitCleanupRef.current);
      exitCleanupRef.current = setTimeout(() => {
        onDismissRef.current();
      }, 210);
    },
    [clearAutoTimer]
  );

  // Reset visual state whenever a new alert arrives
  useEffect(() => {
    if (!alert) {
      setEntered(false);
      setOffset({x: 0, y: 0});
      setIsDragging(false);
      setExitDir(null);
      clearAutoTimer();
      return;
    }

    setOffset({x: 0, y: 0});
    setIsDragging(false);
    setExitDir(null);
    setEntered(false);
    const raf = requestAnimationFrame(() => setEntered(true));

    return () => {
      cancelAnimationFrame(raf);
      if (exitCleanupRef.current) clearTimeout(exitCleanupRef.current);
    };
  }, [alert?.id, clearAutoTimer]);

  // 9-second auto-dismiss timer (paused while user is dragging)
  useEffect(() => {
    if (!alert || isDragging || exitDir) {
      clearAutoTimer();
      return;
    }
    dismissTimeoutRef.current = setTimeout(() => {
      triggerAnimatedDismiss('up');
    }, durationMs);

    return () => clearAutoTimer();
  }, [alert, durationMs, isDragging, exitDir, clearAutoTimer, triggerAnimatedDismiss]);

  if (!alert) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (exitDir) return;
    clearAutoTimer();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      pointerId: e.pointerId,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback on browsers without pointer capture support
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const rawDy = e.clientY - start.y;
    if (Math.abs(dx) > 6 || Math.abs(rawDy) > 6) {
      start.moved = true;
    }
    // Free horizontal & upward slide; gentle rubber-band resistance if pulled down
    const dy = rawDy > 0 ? rawDy * 0.25 : rawDy;
    setOffset({x: dx, y: dy});
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    dragStartRef.current = null;
    setIsDragging(false);

    try {
      if (start.pointerId !== null) {
        e.currentTarget.releasePointerCapture(start.pointerId);
      }
    } catch {
      // Ignore if not captured
    }

    const dx = e.clientX - start.x;
    const rawDy = e.clientY - start.y;
    const dy = rawDy > 0 ? rawDy * 0.25 : rawDy;
    const dt = Math.max(16, performance.now() - start.time);
    const vx = dx / dt;
    const vy = dy / dt;

    const dir = evaluateBannerSwipeDismiss(dx, dy, vx, vy);
    if (dir) {
      triggerAnimatedDismiss(dir);
      return;
    }

    setOffset({x: 0, y: 0});
    if (!start.moved && onTap) {
      onTap(alert);
    }
  };

  let transformStyle = `translate3d(${offset.x}px, ${offset.y}px, 0)`;
  let opacity = Math.max(0.2, 1 - (Math.abs(offset.x) / 180 + Math.abs(Math.min(0, offset.y)) / 110));

  if (exitDir === 'left') {
    transformStyle = 'translate3d(-115%, 0, 0)';
    opacity = 0;
  } else if (exitDir === 'right') {
    transformStyle = 'translate3d(115%, 0, 0)';
    opacity = 0;
  } else if (exitDir === 'up') {
    transformStyle = 'translate3d(0, -130%, 0)';
    opacity = 0;
  } else if (!entered) {
    transformStyle = 'translate3d(0, -120%, 0)';
    opacity = 0;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="push-alert-banner"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => {
        dragStartRef.current = null;
        setIsDragging(false);
        setOffset({x: 0, y: 0});
      }}
      style={{
        transform: transformStyle,
        opacity,
        touchAction: 'none',
        transition: isDragging
          ? 'none'
          : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
      }}
      className="absolute top-3 left-3 right-3 z-50 select-none cursor-grab active:cursor-grabbing rounded-2xl bg-white/95 dark:bg-[#22252A]/95 backdrop-blur-xl border border-zinc-200/80 dark:border-white/10 px-3.5 pt-3 pb-2 shadow-[0_14px_34px_rgba(0,0,0,0.22)]"
    >
      <div className="flex items-start gap-3">
        <BankAvatarBadge
          bankName={alert.bank}
          logo={alert.bankLogo}
          singleLetterFallback
          size={38}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#111827] dark:text-white">
              {alert.title}
            </span>
            <span className="text-[11px] text-zinc-400 dark:text-zinc-400">
              now
            </span>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-200 mt-0.5 leading-snug line-clamp-2">
            {alert.body}
          </p>
        </div>
      </div>
      <div className="mt-2 flex justify-center" aria-hidden="true">
        <span className="w-9 h-1 rounded-full bg-zinc-300/80 dark:bg-white/20" />
      </div>
    </div>
  );
};
