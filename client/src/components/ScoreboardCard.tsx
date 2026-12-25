import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, RefreshCw, Target, TrendingUp } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import { LiveEqualizer } from './CricketAnimations';
import type { BallRecord, MatchScorecard } from '../types';
import type { WsStatus } from '../hooks/useMatchSocket';

interface ScoreboardCardProps {
  scorecard: MatchScorecard | null;
  balls: BallRecord[];
  wsStatus: WsStatus;
  loading: boolean;
}

function getTeamCode(name: string): string {
  return name.slice(0, 3).toUpperCase();
}

function renderMiniBall(ball: BallRecord): { label: string; cls: string } {
  if (ball.is_wicket) return { label: 'W', cls: 'bg-[var(--kb-crimson)] text-white border-[var(--kb-crimson)]' };
  if (ball.extra_type === 'wide') return { label: 'Wd', cls: 'bg-[var(--kb-amber)] text-white border-[var(--kb-amber)]' };
  if (ball.extra_type === 'noball') return { label: 'Nb', cls: 'bg-[var(--kb-amber)] text-white border-[var(--kb-amber)]' };
  if (ball.runs === 6) return { label: '6', cls: 'bg-[var(--kb-amber)] text-white font-bold border-[var(--kb-amber)]' };
  if (ball.runs === 4) return { label: '4', cls: 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)] font-bold border-[var(--kb-primary)]' };
  if (ball.runs === 0) return { label: '•', cls: 'bg-[var(--kb-low)] text-[var(--kb-muted)] border-[var(--kb-border)]' };
  return { label: String(ball.runs), cls: 'bg-[var(--kb-card)] text-[var(--kb-text)] border-[var(--kb-border)]' };
}

export const ScoreboardCard: React.FC<ScoreboardCardProps> = ({
  scorecard,
  balls,
  wsStatus,
  loading,
}) => {
  if (loading && !scorecard) {
    return (
      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-6 animate-pulse space-y-4">
        <div className="flex justify-between">
          <div className="h-4 w-48 bg-[var(--kb-container)] rounded" />
          <div className="h-5 w-20 bg-[var(--kb-container)] rounded-full" />
        </div>
        <div className="h-12 w-56 bg-[var(--kb-container)] rounded" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-16 bg-[var(--kb-low)] rounded-xl" />
          <div className="h-16 bg-[var(--kb-low)] rounded-xl" />
        </div>
      </div>
    );
  }

  if (!scorecard) {
    return (
      <div className="rounded-2xl border border-[var(--kb-crimson)]/40 bg-[var(--kb-crimson-bg)] text-[var(--kb-crimson-text)] p-5 text-sm">
        Unable to load match scorecard. Please check your connection.
      </div>
    );
  }

  const active = scorecard.currentInnings === 2 ? scorecard.innings2 : scorecard.innings1;
  const activeBatters = active.batters.filter((b) => !b.isOut).slice(-2);
  const currentBowler = active.bowlers[active.bowlers.length - 1];

  const currentOverNum = Math.floor(active.legalBalls / 6) + 1;
  const displayOverNum =
    active.legalBalls > 0 && active.legalBalls % 6 === 0
      ? Math.floor(active.legalBalls / 6)
      : currentOverNum;
  const currentOverBalls = balls.filter(
    (b) => b.innings === scorecard.currentInnings && b.over_num === displayOverNum
  );

  const maxBalls = scorecard.oversLimit * 6;
  const ballsRemaining = Math.max(0, maxBalls - active.legalBalls);
  const runsNeeded =
    scorecard.targetRuns !== null ? Math.max(0, scorecard.targetRuns - active.runs) : null;
  const reqRunRate =
    runsNeeded !== null && ballsRemaining > 0
      ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2))
      : null;

  return (
    <section
      aria-label="Live Match Scoreboard"
      aria-live="polite"
      className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 sm:p-6 shadow-xs"
    >
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-[var(--kb-pitch)] border border-[var(--kb-border)]/60 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-[var(--kb-primary)]">
            {scorecard.oversLimit}-Over Format
          </span>
          <h2 className="font-display text-sm sm:text-base font-bold text-[var(--kb-text)] truncate">
            {scorecard.title}
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wide ${
            wsStatus === 'connected'
              ? 'bg-[var(--kb-crimson-bg)] text-[var(--kb-crimson-text)]'
              : wsStatus === 'offline'
              ? 'bg-[var(--kb-amber-bg)] text-[var(--kb-amber-text)]'
              : 'bg-[var(--kb-container)] text-[var(--kb-muted)]'
          }`}
        >
          {wsStatus === 'connected' && <LiveEqualizer />}
          {wsStatus === 'offline' && <WifiOff className="h-3.5 w-3.5" />}
          {(wsStatus === 'connecting' || wsStatus === 'reconnecting') && (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          )}
          {wsStatus === 'connected'
            ? 'LIVE'
            : wsStatus === 'offline'
            ? 'OFFLINE CACHE'
            : 'SYNCING'}
        </span>
      </div>

      {/* Main Broadcast Score Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-y border-[var(--kb-border)]/60 py-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--kb-primary)] text-[var(--kb-on-primary)] font-display text-sm font-bold shadow-xs">
            {getTeamCode(active.battingTeam)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[var(--kb-muted)]">
                {active.battingTeam}
              </span>
              <span className="rounded-full bg-[var(--kb-container)] px-2 py-0.5 text-[11px] font-bold text-[var(--kb-muted)]">
                INN {scorecard.currentInnings}
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={`${active.runs}-${active.wickets}`}
                  initial={{ opacity: 0.4, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--kb-primary)] tabular-nums inline-block"
                >
                  <AnimatedNumber value={active.runs} />/{active.wickets}
                </motion.span>
              </AnimatePresence>
              <span className="font-mono-stat text-sm sm:text-lg text-[var(--kb-muted)]">
                ({active.overs}/{scorecard.oversLimit} ov)
              </span>
            </div>
          </div>
        </div>

        {/* Pitch-tinted Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 rounded-2xl bg-[var(--kb-pitch)] border border-[var(--kb-border)]/60 px-4 sm:px-5 py-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--kb-muted)] flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-[var(--kb-primary)]" /> CRR
            </div>
            <div className="font-mono-stat text-lg font-bold text-[var(--kb-text)]">
              {active.runRate.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--kb-muted)] flex items-center gap-1">
              <Target className="h-3 w-3 text-[var(--kb-amber)]" /> RRR
            </div>
            <div className="font-mono-stat text-lg font-bold text-[var(--kb-text)]">
              {reqRunRate !== null ? reqRunRate.toFixed(2) : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--kb-muted)]">
              Target
            </div>
            <div className="font-mono-stat text-lg font-bold text-[var(--kb-text)]">
              {scorecard.targetRuns ?? '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--kb-muted)]">
              {runsNeeded !== null ? 'To Win' : '1st Inn'}
            </div>
            <div className="font-mono-stat text-lg font-bold text-[var(--kb-primary)]">
              {runsNeeded !== null
                ? `${runsNeeded} (${ballsRemaining}b)`
                : `${scorecard.innings1.runs}/${scorecard.innings1.wickets}`}
            </div>
          </div>
        </div>
      </div>

      {scorecard.resultText && (
        <div className="mt-3 rounded-xl bg-[var(--kb-pitch)] border border-[var(--kb-primary)]/40 px-4 py-2.5 text-sm font-bold text-[var(--kb-primary)] text-center">
          🏆 {scorecard.resultText}
        </div>
      )}

      {/* Current Over Timeline Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 px-4 py-2.5">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--kb-muted)]">
          Over {displayOverNum}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {currentOverBalls.length === 0 ? (
            <span className="text-xs text-[var(--kb-muted)]">New over starting...</span>
          ) : (
            currentOverBalls.map((b) => {
              const mini = renderMiniBall(b);
              return (
                <motion.span
                  key={b.seq}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                  title={`Ball #${b.seq}`}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full border font-mono-stat text-xs font-bold ${mini.cls}`}
                >
                  {mini.label}
                </motion.span>
              );
            })
          )}
        </div>
      </div>

      {/* Batters & Bowler Broadcast Grid */}
      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
        <div className="rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 p-3.5">
          <div className="grid grid-cols-12 text-xs font-bold uppercase tracking-wider text-[var(--kb-muted)] mb-1.5">
            <span className="col-span-6">Batter</span>
            <span className="col-span-2 text-right">R</span>
            <span className="col-span-2 text-right">B</span>
            <span className="col-span-2 text-right">SR</span>
          </div>
          {activeBatters.length === 0 ? (
            <div className="text-[var(--kb-muted)] py-1 text-xs">Waiting for first delivery...</div>
          ) : (
            activeBatters.map((b, idx) => {
              const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(0) : '0';
              return (
                <div
                  key={b.name}
                  className="grid grid-cols-12 items-center py-1.5 border-t border-[var(--kb-border)]/40 first:border-t-0"
                >
                  <span className="col-span-6 font-semibold truncate text-[var(--kb-text)]">
                    {b.name}
                    {idx === 0 && <span className="ml-1 text-[var(--kb-primary)]">*</span>}
                  </span>
                  <span className="col-span-2 text-right font-mono-stat font-bold text-[var(--kb-text)]">
                    {b.runs}
                  </span>
                  <span className="col-span-2 text-right font-mono-stat text-[var(--kb-muted)]">
                    {b.balls}
                  </span>
                  <span className="col-span-2 text-right font-mono-stat text-[var(--kb-muted)]">
                    {sr}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div className="rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 p-3.5">
          <div className="grid grid-cols-12 text-xs font-bold uppercase tracking-wider text-[var(--kb-muted)] mb-1.5">
            <span className="col-span-5">Bowler</span>
            <span className="col-span-2 text-right">O</span>
            <span className="col-span-2 text-right">R</span>
            <span className="col-span-1 text-right">W</span>
            <span className="col-span-2 text-right">ECON</span>
          </div>
          {!currentBowler ? (
            <div className="text-[var(--kb-muted)] py-1 text-xs">Waiting for bowler...</div>
          ) : (
            <div className="grid grid-cols-12 items-center py-1.5">
              <span className="col-span-5 font-semibold truncate text-[var(--kb-text)]">
                {currentBowler.name}
              </span>
              <span className="col-span-2 text-right font-mono-stat text-[var(--kb-text)]">
                {currentBowler.overs}
              </span>
              <span className="col-span-2 text-right font-mono-stat text-[var(--kb-text)]">
                {currentBowler.runs}
              </span>
              <span className="col-span-1 text-right font-mono-stat font-bold text-[var(--kb-primary)]">
                {currentBowler.wickets}
              </span>
              <span className="col-span-2 text-right font-mono-stat text-[var(--kb-muted)]">
                {currentBowler.legalBalls > 0
                  ? ((currentBowler.runs / currentBowler.legalBalls) * 6).toFixed(1)
                  : '0.0'}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
