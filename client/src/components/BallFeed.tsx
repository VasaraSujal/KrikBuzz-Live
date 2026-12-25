import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type { BallRecord, InningsSummary } from '../types';

interface BallFeedProps {
  balls: BallRecord[];
  summaries: InningsSummary[];
  allBallsForOverTotals?: BallRecord[];
}

function ballStyle(ball: BallRecord): { label: string; badgeCls: string; cardCls: string } {
  if (ball.is_wicket) {
    return {
      label: 'W',
      badgeCls: 'bg-[var(--kb-crimson)] text-white',
      cardCls: 'border-[var(--kb-crimson)]/40 bg-[var(--kb-crimson-bg)]/35',
    };
  }
  if (ball.extra_type === 'wide') {
    return {
      label: 'WD',
      badgeCls: 'bg-[var(--kb-amber)] text-white',
      cardCls: 'border-[var(--kb-border)]/70 bg-[var(--kb-card)]',
    };
  }
  if (ball.extra_type === 'noball') {
    return {
      label: 'NB',
      badgeCls: 'bg-[var(--kb-amber)] text-white',
      cardCls: 'border-[var(--kb-border)]/70 bg-[var(--kb-card)]',
    };
  }
  if (ball.runs === 6) {
    return {
      label: '6',
      badgeCls: 'bg-[var(--kb-amber)] text-white',
      cardCls: 'border-[var(--kb-amber)]/40 bg-[var(--kb-amber-bg)]/25',
    };
  }
  if (ball.runs === 4) {
    return {
      label: '4',
      badgeCls: 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]',
      cardCls: 'border-[var(--kb-primary)]/40 bg-[var(--kb-pitch)]/60',
    };
  }
  if (ball.runs === 0) {
    return {
      label: '0',
      badgeCls: 'bg-[var(--kb-container)] text-[var(--kb-muted)]',
      cardCls: 'border-[var(--kb-border)]/70 bg-[var(--kb-card)]',
    };
  }
  return {
    label: String(ball.runs),
    badgeCls: 'bg-[var(--kb-high)] text-[var(--kb-text)]',
    cardCls: 'border-[var(--kb-border)]/70 bg-[var(--kb-card)]',
  };
}

export const BallFeed: React.FC<BallFeedProps> = ({
  balls,
  summaries,
  allBallsForOverTotals,
}) => {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);
  const sourceForTotals = allBallsForOverTotals ?? balls;

  return (
    <div className="space-y-3">
      {summaries.map((sum) => (
        <div
          key={`summary-${sum.innings}`}
          className="rounded-2xl border border-[var(--kb-primary)]/40 bg-[var(--kb-pitch)] p-4 shadow-xs"
        >
          <div className="flex items-center gap-2 text-[var(--kb-primary)] font-display font-bold text-sm mb-2">
            <Sparkles className="h-4 w-4 shrink-0" />
            Innings {sum.innings} AI Highlights — {sum.battingTeam} ({sum.runs}/{sum.wickets} in{' '}
            {sum.overs} ov)
          </div>
          <ul className="space-y-1.5 text-sm text-[var(--kb-text)]">
            {sum.highlights.map((h, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--kb-primary)] shrink-0" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {ordered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-10 text-center text-sm text-[var(--kb-muted)]">
          No deliveries match this filter yet.
        </div>
      ) : (
        <ul className="space-y-2.5" aria-label="Ball by ball commentary feed">
          <AnimatePresence initial={false}>
            {ordered.map((ball) => {
              const style = ballStyle(ball);
              const isEndOfOver = ball.is_legal && ball.ball_in_over === 6;
              const overTotal = isEndOfOver
                ? sourceForTotals
                    .filter((b) => b.innings === ball.innings && b.over_num === ball.over_num)
                    .reduce((s, b) => s + b.runs + b.extras, 0)
                : null;

              return (
                <React.Fragment key={ball.seq}>
                  {isEndOfOver && (
                    <motion.li
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex items-center justify-between rounded-xl border border-[var(--kb-border)] bg-[var(--kb-container)] px-4 py-2.5 text-xs font-bold text-[var(--kb-text)]"
                    >
                      <span>
                        END OF OVER {ball.over_num} (Innings {ball.innings})
                      </span>
                      <span className="font-mono-stat text-[var(--kb-primary)]">
                        {overTotal} runs in over
                      </span>
                    </motion.li>
                  )}
                  <motion.li
                    layout="position"
                    initial={{ opacity: 0, y: -12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                    className={`flex items-start gap-3.5 rounded-2xl border p-4 shadow-xs transition ${style.cardCls}`}
                  >
                    <div className="flex flex-col items-center shrink-0">
                      <motion.span
                        initial={{ scale: 0.7 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                        className={`flex h-9 w-9 items-center justify-center rounded-full font-mono-stat text-xs font-bold ${style.badgeCls}`}
                      >
                        {style.label}
                      </motion.span>
                      <span className="mt-1 font-mono-stat text-xs text-[var(--kb-muted)]">
                        {ball.over_num - 1}.{ball.ball_in_over}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-[var(--kb-text)] truncate">
                          {ball.bowler} to {ball.batsman}
                        </span>
                        <span className="font-mono-stat text-xs text-[var(--kb-muted)]">
                          #{ball.seq}
                        </span>
                      </div>
                      <p className="mt-1 text-sm sm:text-base leading-relaxed text-[var(--kb-text)]">
                        {ball.commentary ?? (
                          <span className="italic text-[var(--kb-muted)]">
                            Generating AI commentary...
                          </span>
                        )}
                      </p>
                    </div>
                  </motion.li>
                </React.Fragment>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
};
