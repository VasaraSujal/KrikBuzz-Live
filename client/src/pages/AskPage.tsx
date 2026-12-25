import React from 'react';
import { Database, Mic, ShieldAlert } from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { AskMatchPanel } from '../components/AskMatchPanel';

export const AskPage: React.FC = () => {
  const { matchId, scorecard } = useMatch();
  const activeInn = scorecard
    ? scorecard.currentInnings === 2
      ? scorecard.innings2
      : scorecard.innings1
    : null;
  const topBatter = activeInn
    ? [...activeInn.batters].sort((a, b) => b.runs - a.runs)[0]
    : undefined;
  const topBowler = activeInn
    ? [...activeInn.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]
    : undefined;

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6 space-y-5">
      <div className="border-b border-[var(--kb-border)]/60 pb-4">
        <h1 className="font-display text-2xl font-bold text-[var(--kb-text)]">Ask the Match AI</h1>
        <p className="text-sm text-[var(--kb-muted)] mt-0.5">
          Ask questions about live scores, batters, bowlers, and match targets using text or voice.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <AskMatchPanel matchId={matchId} />
        </div>

        <aside className="lg:col-span-4 space-y-4 text-sm">
          {scorecard && activeInn && (
            <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 shadow-xs">
              <div className="font-display text-base font-bold text-[var(--kb-text)]">
                Live Grounded Facts
              </div>
              <div className="space-y-2 text-[var(--kb-muted)]">
                <div className="flex justify-between border-b border-[var(--kb-border)]/50 pb-2">
                  <span>Current Score</span>
                  <span className="font-mono-stat font-bold text-[var(--kb-text)]">
                    {activeInn.runs}/{activeInn.wickets} ({activeInn.overs} ov)
                  </span>
                </div>
                <div className="flex justify-between border-b border-[var(--kb-border)]/50 pb-2">
                  <span>Top Batter (Inn)</span>
                  <span className="font-semibold text-[var(--kb-primary)]">
                    {topBatter ? `${topBatter.name} (${topBatter.runs})` : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Top Bowler (Inn)</span>
                  <span className="font-semibold text-[var(--kb-primary)]">
                    {topBowler ? `${topBowler.name} (${topBowler.wickets}/${topBowler.runs})` : '—'}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-4 flex items-start gap-3 shadow-xs">
            <Database className="h-4 w-4 text-[var(--kb-primary)] shrink-0 mt-1" />
            <div>
              <div className="font-bold text-[var(--kb-text)] mb-1">Zero Hallucinations</div>
              <p className="text-xs text-[var(--kb-muted)] leading-relaxed">
                Stats are computed from PostgreSQL before calling Gemini so the AI never invents
                numbers.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-4 flex items-start gap-3 shadow-xs">
            <ShieldAlert className="h-4 w-4 text-[var(--kb-amber)] shrink-0 mt-1" />
            <div>
              <div className="font-bold text-[var(--kb-text)] mb-1">Strict Refusal Guardrail</div>
              <p className="text-xs text-[var(--kb-muted)] leading-relaxed">
                Questions outside stored match data (e.g. weather or future outcomes) are refused.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-4 flex items-start gap-3 shadow-xs">
            <Mic className="h-4 w-4 text-[var(--kb-primary)] shrink-0 mt-1" />
            <div>
              <div className="font-bold text-[var(--kb-text)] mb-1">Voice Input Supported</div>
              <p className="text-xs text-[var(--kb-muted)] leading-relaxed">
                Tap the microphone button to ask questions hands-free.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
