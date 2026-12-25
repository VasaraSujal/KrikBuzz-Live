import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Lock, CheckCircle2, Flame } from 'lucide-react';
import { api } from '../api';
import type { AuthUser, LeaderboardEntry, MatchScorecard } from '../types';

interface PredictionsPanelProps {
  matchId: string;
  scorecard: MatchScorecard | null;
  leaderboard: LeaderboardEntry[];
  user: AuthUser | null;
  onRequireAuth: () => void;
}

const BUCKETS: Array<{ id: '0-5' | '6-10' | '11+'; title: string; sub: string }> = [
  { id: '0-5', title: '0–5', sub: 'Tight Over' },
  { id: '6-10', title: '6–10', sub: 'Balanced' },
  { id: '11+', title: '11+', sub: 'Big Over' },
];

export const PredictionsPanel: React.FC<PredictionsPanelProps> = ({
  matchId,
  scorecard,
  leaderboard,
  user,
  onRequireAuth,
}) => {
  const [selectedBucket, setSelectedBucket] = useState<'0-5' | '6-10' | '11+'>('6-10');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const active = scorecard
    ? scorecard.currentInnings === 2
      ? scorecard.innings2
      : scorecard.innings1
    : null;

  const currentStartedOver = active ? Math.floor(active.legalBalls / 6) + 1 : 1;
  const overAlreadyStarted = active
    ? active.legalBalls % 6 > 0 || active.overRuns[currentStartedOver] !== undefined
    : false;
  const targetOver = overAlreadyStarted ? currentStartedOver + 1 : currentStartedOver;
  const isOverAvailable =
    scorecard !== null &&
    scorecard.status !== 'completed' &&
    targetOver <= scorecard.oversLimit;

  const handlePredict = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!scorecard) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      await api.submitPrediction(matchId, scorecard.currentInnings, targetOver, selectedBucket);
      setStatusMsg(
        `Locked in "${selectedBucket}" runs for Innings ${scorecard.currentInnings}, Over ${targetOver}!`
      );
    } catch (err) {
      setErrorMsg((err as Error).message || 'Could not submit prediction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[var(--kb-amber)]" />
            <h3 className="font-display text-base font-bold text-[var(--kb-text)]">
              Predict Next Over Runs
            </h3>
          </div>
          <span className="rounded-full bg-[var(--kb-container)] px-3 py-1 text-xs font-semibold text-[var(--kb-muted)]">
            10 pts exact · 3 pts adjacent
          </span>
        </div>

        {isOverAvailable ? (
          <>
            <p className="text-sm text-[var(--kb-muted)] mb-3.5">
              Target:{' '}
              <span className="font-bold text-[var(--kb-primary)]">
                Innings {scorecard?.currentInnings}, Over {targetOver}
              </span>{' '}
              (locks automatically on first ball)
            </p>
            <div className="grid grid-cols-3 gap-3 mb-4">
              {BUCKETS.map((b) => (
                <motion.button
                  key={b.id}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setSelectedBucket(b.id)}
                  className={`rounded-2xl py-3.5 px-2 border text-center transition ${
                    selectedBucket === b.id
                      ? 'border-[var(--kb-primary)] bg-[var(--kb-pitch)] text-[var(--kb-text)] shadow-xs'
                      : 'border-[var(--kb-border)]/70 bg-[var(--kb-low)] text-[var(--kb-muted)] hover:border-[var(--kb-primary)]/50'
                  }`}
                >
                  <div className="font-mono-stat text-lg font-bold text-[var(--kb-text)]">
                    {b.title}
                  </div>
                  <div className="text-xs text-[var(--kb-muted)] mt-0.5">{b.sub}</div>
                </motion.button>
              ))}
            </div>
            <button
              type="button"
              onClick={handlePredict}
              disabled={submitting}
              className="w-full rounded-full bg-[var(--kb-primary)] py-3 text-sm font-semibold text-[var(--kb-on-primary)] hover:bg-[var(--kb-primary-hover)] disabled:opacity-60 transition"
            >
              {submitting ? 'Locking in...' : user ? 'Lock Prediction' : 'Sign In to Predict'}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 p-4 text-sm text-[var(--kb-muted)]">
            <Lock className="h-4 w-4 text-[var(--kb-amber)] shrink-0" />
            All overs for the current innings have started or match is completed.
          </div>
        )}

        {statusMsg && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--kb-pitch)] border border-[var(--kb-primary)]/40 px-3.5 py-2.5 text-sm text-[var(--kb-primary)] font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-[var(--kb-crimson-bg)] border border-[var(--kb-crimson)]/40 px-3.5 py-2.5 text-sm text-[var(--kb-crimson-text)]"
          >
            {errorMsg}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[var(--kb-amber)]" />
            <h3 className="font-display text-base font-bold text-[var(--kb-text)]">
              Live Match Leaderboard
            </h3>
          </div>
          <span className="text-xs font-semibold text-[var(--kb-muted)]">
            {leaderboard.length} ranked
          </span>
        </div>
        {leaderboard.length === 0 ? (
          <p className="text-sm text-[var(--kb-muted)] py-4 text-center">
            No overs scored yet. Lock a prediction to climb the board!
          </p>
        ) : (
          <ol className="space-y-2">
            <AnimatePresence initial={false}>
              {leaderboard.map((entry, idx) => {
                const rankBadge =
                  idx === 0
                    ? 'bg-amber-400 text-slate-950'
                    : idx === 1
                    ? 'bg-slate-300 text-slate-950'
                    : idx === 2
                    ? 'bg-amber-700 text-white'
                    : 'bg-[var(--kb-container)] text-[var(--kb-muted)]';
                return (
                  <motion.li
                    key={entry.userId}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-sm ${
                      user?.id === entry.userId
                        ? 'border-[var(--kb-primary)] bg-[var(--kb-pitch)]'
                        : 'border-[var(--kb-border)]/60 bg-[var(--kb-low)]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono-stat text-xs font-bold ${rankBadge}`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-[var(--kb-text)]">{entry.name}</div>
                        <div className="text-xs text-[var(--kb-muted)]">
                          {entry.exactHits} exact · {entry.predictionsCount} picks
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-stat text-base font-bold text-[var(--kb-primary)]">
                      {entry.totalPoints} pts
                    </span>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </div>
  );
};
