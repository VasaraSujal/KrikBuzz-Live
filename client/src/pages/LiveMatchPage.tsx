import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, MessageSquare, Sparkles, Trophy } from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { ScoreboardCard } from '../components/ScoreboardCard';
import { BallFeed } from '../components/BallFeed';
import { CelebrationBanner } from '../components/CricketAnimations';

type BallFilter = 'all' | 'boundaries' | 'wickets' | 'extras';

export const LiveMatchPage: React.FC = () => {
  const { matchId, setMatchId, matches, scorecard, balls, summaries, wsStatus, loading, leaderboard } =
    useMatch();
  const [filter, setFilter] = useState<BallFilter>('all');

  const filteredBalls = balls.filter((b) => {
    if (filter === 'boundaries') return b.runs === 4 || b.runs === 6;
    if (filter === 'wickets') return b.is_wicket;
    if (filter === 'extras') return b.extra_type !== null || b.extras > 0;
    return true;
  });

  const latestBall = balls[balls.length - 1];

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6 space-y-5">
      {/* Dynamic Quick Match Switcher */}
      {matches.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-[var(--kb-border)]/70 bg-[var(--kb-card)] px-4 py-2 text-xs shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold uppercase tracking-wider text-[var(--kb-muted)]">
              Matches:
            </span>
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMatchId(m.id)}
                className={`rounded-full px-3 py-1 font-semibold transition ${
                  m.id === matchId
                    ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]'
                    : 'bg-[var(--kb-low)] text-[var(--kb-text)] hover:bg-[var(--kb-container)]'
                }`}
              >
                {m.team_a} vs {m.team_b}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Link to="/scorecard" className="font-semibold text-[var(--kb-primary)] hover:underline">
              Full Scorecard
            </Link>
            <span className="text-[var(--kb-border)]">|</span>
            <Link to="/predictions" className="font-semibold text-[var(--kb-primary)] hover:underline">
              Predict Over
            </Link>
          </div>
        </div>
      )}

      <CelebrationBanner latestBall={latestBall} />
      <ScoreboardCard scorecard={scorecard} balls={balls} wsStatus={wsStatus} loading={loading} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--kb-text)]">
                Ball-by-Ball Commentary
              </h2>
              <p className="text-xs text-[var(--kb-muted)]">
                {balls.length} deliveries recorded · showing {filteredBalls.length}
              </p>
            </div>

            <div className="flex flex-wrap gap-1 rounded-full border border-[var(--kb-border)]/60 bg-[var(--kb-container)] p-1">
              {(
                [
                  ['all', 'All'],
                  ['boundaries', '4s & 6s'],
                  ['wickets', 'Wickets'],
                  ['extras', 'Extras'],
                ] as Array<[BallFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                    filter === key
                      ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]'
                      : 'text-[var(--kb-muted)] hover:text-[var(--kb-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <BallFeed
            balls={filteredBalls}
            summaries={summaries}
            allBallsForOverTotals={balls}
          />
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 shadow-xs">
            <h3 className="font-display text-base font-bold text-[var(--kb-text)]">
              Match Navigation
            </h3>
            <div className="grid grid-cols-1 gap-2 text-sm">
              <Link
                to="/scorecard"
                className="flex items-center justify-between rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] px-3.5 py-2.5 font-medium text-[var(--kb-text)] hover:border-[var(--kb-primary)]"
              >
                <span className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[var(--kb-primary)]" /> Full Scorecard &amp; Charts
                </span>
                <span>→</span>
              </Link>
              <Link
                to="/predictions"
                className="flex items-center justify-between rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] px-3.5 py-2.5 font-medium text-[var(--kb-text)] hover:border-[var(--kb-primary)]"
              >
                <span className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-[var(--kb-primary)]" /> Predict Next Over
                </span>
                <span>→</span>
              </Link>
              <Link
                to="/chat"
                className="flex items-center justify-between rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] px-3.5 py-2.5 font-medium text-[var(--kb-text)] hover:border-[var(--kb-primary)]"
              >
                <span className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[var(--kb-primary)]" /> Open Fan Chat
                </span>
                <span>→</span>
              </Link>
              <Link
                to="/ask"
                className="flex items-center justify-between rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] px-3.5 py-2.5 font-medium text-[var(--kb-text)] hover:border-[var(--kb-primary)]"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--kb-primary)]" /> Ask Match AI
                </span>
                <span>→</span>
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[var(--kb-text)]">
                Top Predictors
              </h3>
              <Link
                to="/predictions"
                className="text-xs font-semibold text-[var(--kb-primary)] hover:underline"
              >
                View All
              </Link>
            </div>
            {leaderboard.length === 0 ? (
              <p className="text-sm text-[var(--kb-muted)]">No scored predictions yet.</p>
            ) : (
              <ol className="space-y-2">
                {leaderboard.slice(0, 4).map((entry, idx) => (
                  <li
                    key={entry.userId}
                    className="flex items-center justify-between rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-medium text-[var(--kb-text)]">
                      #{idx + 1} {entry.name}
                    </span>
                    <span className="font-mono-stat font-bold text-[var(--kb-primary)]">
                      {entry.totalPoints} pts
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
