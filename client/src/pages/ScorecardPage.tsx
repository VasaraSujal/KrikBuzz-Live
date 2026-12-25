import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Award, Target } from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { FullScorecard } from '../components/FullScorecard';

export const ScorecardPage: React.FC = () => {
  const { scorecard, summaries } = useMatch();

  const allBatters = scorecard
    ? [...scorecard.innings1.batters, ...scorecard.innings2.batters].sort(
        (a, b) => b.runs - a.runs || a.balls - b.balls
      )
    : [];
  const allBowlers = scorecard
    ? [...scorecard.innings1.bowlers, ...scorecard.innings2.bowlers].sort(
        (a, b) => b.wickets - a.wickets || a.runs - b.runs
      )
    : [];

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--kb-border)]/60 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--kb-text)]">
            Full Match Scorecard
          </h1>
          <p className="text-sm text-[var(--kb-muted)] mt-0.5">
            {scorecard?.title ?? 'Loading match details...'} · {scorecard?.oversLimit ?? 5}-over
            format
          </p>
        </div>
        <Link
          to="/live"
          className="rounded-full border border-[var(--kb-border)] bg-[var(--kb-card)] px-4 py-2 text-xs font-semibold text-[var(--kb-primary)] hover:bg-[var(--kb-low)] transition"
        >
          ← Back to Live Centre
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <FullScorecard scorecard={scorecard} />
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 font-display text-base font-bold text-[var(--kb-text)]">
              <Target className="h-4 w-4 text-[var(--kb-primary)]" />
              Innings Summary
            </div>
            {scorecard ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 px-3.5 py-2.5">
                  <span className="font-semibold text-[var(--kb-text)]">
                    1st: {scorecard.innings1.battingTeam}
                  </span>
                  <span className="font-mono-stat font-bold text-[var(--kb-text)]">
                    {scorecard.innings1.runs}/{scorecard.innings1.wickets} ({scorecard.innings1.overs} ov)
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 px-3.5 py-2.5">
                  <span className="font-semibold text-[var(--kb-text)]">
                    2nd: {scorecard.innings2.battingTeam}
                  </span>
                  <span className="font-mono-stat font-bold text-[var(--kb-text)]">
                    {scorecard.innings2.runs}/{scorecard.innings2.wickets} ({scorecard.innings2.overs} ov)
                  </span>
                </div>
                {scorecard.targetRuns !== null && (
                  <div className="text-xs text-[var(--kb-amber)] font-bold pt-1">
                    Target: {scorecard.targetRuns} runs
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[var(--kb-muted)]">Loading innings totals...</p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 font-display text-base font-bold text-[var(--kb-text)]">
              <Award className="h-4 w-4 text-[var(--kb-primary)]" />
              Match Leaders
            </div>
            <div className="space-y-2 text-sm">
              <div className="rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 p-3">
                <div className="text-xs uppercase font-semibold text-[var(--kb-muted)] mb-1">
                  Top Run Scorer
                </div>
                {allBatters[0] ? (
                  <div className="flex justify-between font-semibold text-[var(--kb-text)]">
                    <span>{allBatters[0].name}</span>
                    <span className="font-mono-stat text-[var(--kb-primary)]">
                      {allBatters[0].runs} ({allBatters[0].balls}b)
                    </span>
                  </div>
                ) : (
                  <span className="text-[var(--kb-muted)]">No runs scored yet</span>
                )}
              </div>
              <div className="rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 p-3">
                <div className="text-xs uppercase font-semibold text-[var(--kb-muted)] mb-1">
                  Top Wicket Taker
                </div>
                {allBowlers[0] ? (
                  <div className="flex justify-between font-semibold text-[var(--kb-text)]">
                    <span>{allBowlers[0].name}</span>
                    <span className="font-mono-stat text-[var(--kb-primary)]">
                      {allBowlers[0].wickets}/{allBowlers[0].runs} ({allBowlers[0].overs})
                    </span>
                  </div>
                ) : (
                  <span className="text-[var(--kb-muted)]">No overs bowled yet</span>
                )}
              </div>
            </div>
          </div>

          {summaries.map((sum) => (
            <div
              key={sum.innings}
              className="rounded-2xl border border-[var(--kb-primary)]/40 bg-[var(--kb-pitch)] p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--kb-primary)]">
                <Sparkles className="h-4 w-4" />
                Innings {sum.innings} AI Highlights
              </div>
              <ul className="space-y-1.5 text-sm text-[var(--kb-text)]">
                {sum.highlights.map((h, i) => (
                  <li key={i}>• {h}</li>
                ))}
              </ul>
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
};
