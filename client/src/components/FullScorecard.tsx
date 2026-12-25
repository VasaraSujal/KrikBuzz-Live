import React, { useState } from 'react';
import { motion } from 'framer-motion';
import type { MatchScorecard } from '../types';

interface FullScorecardProps {
  scorecard: MatchScorecard | null;
}

export const FullScorecard: React.FC<FullScorecardProps> = ({ scorecard }) => {
  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(
    scorecard?.currentInnings === 2 ? 2 : 1
  );

  if (!scorecard) {
    return (
      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-6 text-center text-sm text-[var(--kb-muted)]">
        Scorecard not available yet.
      </div>
    );
  }

  const inn = selectedInnings === 1 ? scorecard.innings1 : scorecard.innings2;
  const overEntries = Object.entries(inn.overRuns).sort((a, b) => Number(a[0]) - Number(b[0]));
  const maxOverRuns = Math.max(12, ...overEntries.map(([, r]) => r));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-2xl sm:rounded-full bg-[var(--kb-container)] border border-[var(--kb-border)]/60 p-1">
        <button
          type="button"
          onClick={() => setSelectedInnings(1)}
          className={`rounded-full py-2 text-xs sm:text-sm font-bold transition ${
            selectedInnings === 1
              ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)] shadow-xs'
              : 'text-[var(--kb-muted)] hover:text-[var(--kb-text)]'
          }`}
        >
          1st Inn: {scorecard.innings1.battingTeam} ({scorecard.innings1.runs}/
          {scorecard.innings1.wickets})
        </button>
        <button
          type="button"
          onClick={() => setSelectedInnings(2)}
          className={`rounded-full py-2 text-xs sm:text-sm font-bold transition ${
            selectedInnings === 2
              ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)] shadow-xs'
              : 'text-[var(--kb-muted)] hover:text-[var(--kb-text)]'
          }`}
        >
          2nd Inn: {scorecard.innings2.battingTeam} ({scorecard.innings2.runs}/
          {scorecard.innings2.wickets})
        </button>
      </div>

      {/* Over-by-Over Runs Bar Chart */}
      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--kb-muted)] mb-3">
          Over-by-Over Runs ({inn.battingTeam})
        </h3>
        {overEntries.length === 0 ? (
          <p className="text-sm text-[var(--kb-muted)]">No overs bowled in this innings yet.</p>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div className="flex items-end gap-2.5 sm:gap-3 h-32 pt-4 min-w-max sm:min-w-0">
            {overEntries.map(([overNum, runs]) => {
              const heightPct = Math.max(12, Math.round((runs / maxOverRuns) * 100));
              return (
                <div key={overNum} className="min-w-[36px] flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <span className="font-mono-stat text-xs font-bold text-[var(--kb-primary)]">
                    {runs}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                    className="w-full max-w-[40px] rounded-t-lg bg-[var(--kb-primary)]"
                  />
                  <span className="font-mono-stat text-xs text-[var(--kb-muted)]">Ov {overNum}</span>
                </div>
              );
            })}
          </div>
          </div>
        )}
      </div>

      {/* Batting Table */}
      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] overflow-hidden shadow-xs">
        <div className="bg-[var(--kb-low)] px-4 py-3 border-b border-[var(--kb-border)]/60 font-display text-sm font-bold text-[var(--kb-text)]">
          Batting — {inn.battingTeam}
        </div>
        {inn.batters.length === 0 ? (
          <p className="p-4 text-sm text-[var(--kb-muted)]">Innings not started yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--kb-border)]/60 text-[var(--kb-muted)] text-xs uppercase tracking-wider">
                  <th className="py-2.5 px-4 text-left font-bold">Batter</th>
                  <th className="py-2.5 px-2 text-right font-bold">R</th>
                  <th className="py-2.5 px-2 text-right font-bold">B</th>
                  <th className="py-2.5 px-2 text-right font-bold">4s</th>
                  <th className="py-2.5 px-2 text-right font-bold">6s</th>
                  <th className="py-2.5 px-4 text-right font-bold">SR</th>
                </tr>
              </thead>
              <tbody>
                {inn.batters.map((b) => {
                  const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                  return (
                    <tr
                      key={b.name}
                      className="border-b border-[var(--kb-border)]/35 last:border-b-0 hover:bg-[var(--kb-low)]/60 transition"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[var(--kb-text)]">{b.name}</div>
                        <div className="text-xs text-[var(--kb-muted)]">
                          {b.isOut ? b.dismissal ?? 'out' : 'not out'}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-right font-mono-stat font-bold text-[var(--kb-text)]">
                        {b.runs}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-stat text-[var(--kb-muted)]">
                        {b.balls}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-stat text-[var(--kb-muted)]">
                        {b.fours}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-stat text-[var(--kb-muted)]">
                        {b.sixes}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-stat text-[var(--kb-muted)]">
                        {sr}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bowling Table */}
      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] overflow-hidden shadow-xs">
        <div className="bg-[var(--kb-low)] px-4 py-3 border-b border-[var(--kb-border)]/60 font-display text-sm font-bold text-[var(--kb-text)]">
          Bowling
        </div>
        {inn.bowlers.length === 0 ? (
          <p className="p-4 text-sm text-[var(--kb-muted)]">No overs bowled yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--kb-border)]/60 text-[var(--kb-muted)] text-xs uppercase tracking-wider">
                  <th className="py-2.5 px-4 text-left font-bold">Bowler</th>
                  <th className="py-2.5 px-2 text-right font-bold">O</th>
                  <th className="py-2.5 px-2 text-right font-bold">R</th>
                  <th className="py-2.5 px-2 text-right font-bold">W</th>
                  <th className="py-2.5 px-4 text-right font-bold">ECON</th>
                </tr>
              </thead>
              <tbody>
                {inn.bowlers.map((bw) => {
                  const econ =
                    bw.legalBalls > 0 ? ((bw.runs / bw.legalBalls) * 6).toFixed(2) : '0.00';
                  return (
                    <tr
                      key={bw.name}
                      className="border-b border-[var(--kb-border)]/35 last:border-b-0 hover:bg-[var(--kb-low)]/60 transition"
                    >
                      <td className="py-3 px-4 font-semibold text-[var(--kb-text)]">{bw.name}</td>
                      <td className="py-3 px-2 text-right font-mono-stat text-[var(--kb-muted)]">
                        {bw.overs}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-stat text-[var(--kb-muted)]">
                        {bw.runs}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-stat font-bold text-[var(--kb-primary)]">
                        {bw.wickets}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-stat text-[var(--kb-muted)]">
                        {econ}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
