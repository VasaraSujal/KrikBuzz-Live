import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { BallRecord } from '../types';

export const SpinningCricketBall: React.FC<{ className?: string }> = ({ className = 'h-8 w-8' }) => (
  <svg
    viewBox="0 0 64 64"
    className={`animate-spin-seam ${className}`}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="cricketBallGrad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#ef4444" />
        <stop offset="65%" stopColor="#b91c1c" />
        <stop offset="100%" stopColor="#7f1d1d" />
      </radialGradient>
    </defs>
    <circle cx="32" cy="32" r="28" fill="url(#cricketBallGrad)" stroke="#fecaca" strokeWidth="1.5" />
    <path
      d="M16 14 Q32 32 16 50 M48 14 Q32 32 48 50"
      fill="none"
      stroke="#fef2f2"
      strokeWidth="2.5"
      strokeDasharray="3.5 3.5"
      strokeLinecap="round"
    />
  </svg>
);

export const LiveEqualizer: React.FC = () => (
  <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
    <span className="w-0.5 h-full bg-current rounded-full origin-bottom eq-bar-1" />
    <span className="w-0.5 h-full bg-current rounded-full origin-bottom eq-bar-2" />
    <span className="w-0.5 h-full bg-current rounded-full origin-bottom eq-bar-3" />
  </span>
);

export const CelebrationBanner: React.FC<{ latestBall: BallRecord | undefined }> = ({
  latestBall,
}) => {
  const [event, setEvent] = useState<{
    seq: number;
    label: string;
    sub: string;
    tone: 'six' | 'four' | 'wicket';
  } | null>(null);
  const lastSeqSeen = useRef<number>(0);

  useEffect(() => {
    if (!latestBall) return;
    if (lastSeqSeen.current === 0) {
      lastSeqSeen.current = latestBall.seq;
      return;
    }
    if (latestBall.seq <= lastSeqSeen.current) return;
    lastSeqSeen.current = latestBall.seq;

    let next: typeof event = null;
    if (latestBall.is_wicket) {
      next = {
        seq: latestBall.seq,
        label: 'WICKET!',
        sub: `${latestBall.batsman} (${latestBall.wicket_type ?? 'out'}) b ${latestBall.bowler}`,
        tone: 'wicket',
      };
    } else if (latestBall.runs === 6) {
      next = {
        seq: latestBall.seq,
        label: 'MAXIMUM SIX!',
        sub: `${latestBall.batsman} launches ${latestBall.bowler} into the stands!`,
        tone: 'six',
      };
    } else if (latestBall.runs === 4) {
      next = {
        seq: latestBall.seq,
        label: 'CRACKING FOUR!',
        sub: `${latestBall.batsman} finds the boundary off ${latestBall.bowler}`,
        tone: 'four',
      };
    }

    if (next) {
      setEvent(next);
      const timer = window.setTimeout(() => setEvent(null), 2600);
      return () => clearTimeout(timer);
    }
  }, [latestBall]);

  const toneCls =
    event?.tone === 'wicket'
      ? 'bg-rose-600 text-white border-rose-400'
      : event?.tone === 'six'
      ? 'bg-emerald-600 text-white border-emerald-400'
      : 'bg-sky-600 text-white border-sky-400';

  return (
    <AnimatePresence>
      {event && (
        <motion.div
          key={event.seq}
          initial={{ opacity: 0, y: -18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 380, damping: 24 }}
          className={`rounded-xl border px-4 py-3 shadow-lg flex items-center justify-between gap-3 ${toneCls}`}
        >
          <div className="flex items-center gap-3">
            <SpinningCricketBall className="h-8 w-8 shrink-0" />
            <div>
              <div className="text-sm font-black tracking-wider uppercase">{event.label}</div>
              <div className="text-xs opacity-95 font-medium">{event.sub}</div>
            </div>
          </div>
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
            #{event.seq}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
