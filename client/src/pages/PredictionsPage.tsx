import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Trophy, Lock, CheckCircle2 } from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { PredictionsPanel } from '../components/PredictionsPanel';

export const PredictionsPage: React.FC = () => {
  const { matchId, scorecard, leaderboard, user } = useMatch();
  const navigate = useNavigate();

  const activeInn = scorecard
    ? scorecard.currentInnings === 2
      ? scorecard.innings2
      : scorecard.innings1
    : null;
  const overEntries = activeInn
    ? Object.entries(activeInn.overRuns).sort((a, b) => Number(a[0]) - Number(b[0]))
    : [];

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6 space-y-5">
      <div className="border-b border-[var(--kb-border)]/60 pb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--kb-text)]">
            Over Predictions &amp; Leaderboard
          </h1>
          <p className="text-sm text-[var(--kb-muted)] mt-0.5">
            Predict the runs bucket for the next over before its first ball is bowled.
          </p>
        </div>
        {activeInn && (
          <span className="rounded-full border border-[var(--kb-border)] bg-[var(--kb-card)] px-4 py-1.5 font-mono-stat text-xs font-bold text-[var(--kb-text)] shadow-xs">
            Inn {scorecard?.currentInnings}: {activeInn.runs}/{activeInn.wickets} (
            {activeInn.overs} ov)
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <PredictionsPanel
            matchId={matchId}
            scorecard={scorecard}
            leaderboard={leaderboard}
            user={user}
            onRequireAuth={() => navigate('/login', { state: { from: '/predictions' } })}
          />
        </div>

        <aside className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 font-display text-base font-bold text-[var(--kb-text)]">
              <Trophy className="h-4 w-4 text-[var(--kb-primary)]" />
              Scoring &amp; Rules
            </div>
            <ul className="space-y-2.5 text-sm text-[var(--kb-muted)]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[var(--kb-primary)] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[var(--kb-text)]">Exact Bucket (+10 pts):</strong> Your
                  predicted bucket matches the total runs scored in that over.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[var(--kb-amber)] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[var(--kb-text)]">Adjacent Bucket (+3 pts):</strong> Off
                  by one bucket (e.g. 0–5 vs 6–10, or 6–10 vs 11+).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="h-4 w-4 text-[var(--kb-muted)] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[var(--kb-text)]">Over Lock:</strong> One prediction per
                  fan per over, locked automatically on the 1st ball.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 shadow-xs">
            <h3 className="font-display text-base font-bold text-[var(--kb-text)]">
              Completed &amp; Current Over Totals (Inn {scorecard?.currentInnings ?? 1})
            </h3>
            {overEntries.length === 0 ? (
              <p className="text-sm text-[var(--kb-muted)]">No overs bowled yet.</p>
            ) : (
              <div className="space-y-2 text-sm">
                {overEntries.map(([ov, runs]) => {
                  const bucket = runs <= 5 ? '0–5' : runs <= 10 ? '6–10' : '11+';
                  return (
                    <div
                      key={ov}
                      className="flex items-center justify-between rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 px-3.5 py-2.5"
                    >
                      <span className="font-medium text-[var(--kb-text)]">Over {ov}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-stat text-[var(--kb-text)] font-bold">
                          {runs} runs
                        </span>
                        <span className="rounded-full bg-[var(--kb-pitch)] border border-[var(--kb-primary)]/30 px-2.5 py-0.5 font-mono-stat text-xs font-bold text-[var(--kb-primary)]">
                          {bucket}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
