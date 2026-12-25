import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { StaggerGrid, StaggerItem } from '../components/MotionPrimitives';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { LiveEqualizer, SpinningCricketBall } from '../components/CricketAnimations';
import {
  ArrowRight,
  BarChart3,
  MessageSquare,
  Radio,
  Sparkles,
  Trophy,
  Users,
  Zap,
  Activity,
} from 'lucide-react';
import { useMatch } from '../context/MatchContext';

export const HomePage: React.FC = () => {
  const { matchId, setMatchId, matches, scorecard, balls, leaderboard, wsStatus, loading } =
    useMatch();
  const [previewTab, setPreviewTab] = useState<'score' | 'leaders'>('score');
  const [squadTab, setSquadTab] = useState<1 | 2>(1);

  const activeInn = scorecard
    ? scorecard.currentInnings === 2
      ? scorecard.innings2
      : scorecard.innings1
    : null;
  const recentBalls = [...balls].slice(-6);
  const topBatter = activeInn
    ? [...activeInn.batters].sort((a, b) => b.runs - a.runs)[0]
    : undefined;
  const topBowler = activeInn
    ? [...activeInn.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]
    : undefined;

  const totalBoundaries = balls.filter((b) => b.runs === 4 || b.runs === 6).length;
  const totalWickets =
    (scorecard?.innings1.wickets ?? 0) + (scorecard?.innings2.wickets ?? 0);

  // Dynamic squad players derived from live server match data
  const squadInnings = squadTab === 1 ? scorecard?.innings1 : scorecard?.innings2;
  const oppositeInnings = squadTab === 1 ? scorecard?.innings2 : scorecard?.innings1;
  const dynamicPlayers = [
    ...(squadInnings?.batters.map((b) => ({
      name: b.name,
      stat: `${b.runs} (${b.balls}b)`,
      role: b.isOut ? b.dismissal ?? 'out' : 'Batting',
    })) ?? []),
    ...(oppositeInnings?.bowlers.map((bw) => ({
      name: bw.name,
      stat: `${bw.wickets}/${bw.runs} (${bw.overs})`,
      role: 'Bowler',
    })) ?? []),
  ];

  const maxBalls = (scorecard?.oversLimit ?? 5) * 6;
  const ballsRemaining = activeInn ? Math.max(0, maxBalls - activeInn.legalBalls) : 0;
  const runsNeeded =
    scorecard?.targetRuns !== null && scorecard?.targetRuns !== undefined && activeInn
      ? Math.max(0, scorecard.targetRuns - activeInn.runs)
      : null;

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Live Telemetry Marquee */}
      <div className="overflow-hidden rounded-full border border-[var(--kb-border)]/70 bg-[var(--kb-card)] py-2 shadow-xs">
        <div className="animate-marquee items-center gap-8 text-xs font-medium text-[var(--kb-muted)]">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 px-4">
              <span className="inline-flex items-center gap-2 font-bold text-[var(--kb-primary)]">
                <LiveEqualizer />
                LIVE TELEMETRY
              </span>
              <span className="font-semibold text-[var(--kb-text)]">
                {scorecard?.title ?? 'Loading live match...'}
              </span>
              <span className="font-mono-stat font-bold text-[var(--kb-text)]">
                {activeInn
                  ? `${activeInn.battingTeam} ${activeInn.runs}/${activeInn.wickets} (${activeInn.overs} ov)`
                  : 'Syncing...'}
              </span>
              <span>
                {topBatter ? `Top Batter: ${topBatter.name} ${topBatter.runs} (${topBatter.balls})` : 'Waiting for first ball'}
              </span>
              <span>
                {topBowler ? `Top Bowler: ${topBowler.name} ${topBowler.wickets}/${topBowler.runs}` : ''}
              </span>
              <Link to="/live" className="font-bold text-[var(--kb-primary)] hover:underline">
                Open Live Centre →
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Editorial Hero + Live Match Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <article className="lg:col-span-7 relative overflow-hidden rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-4 sm:p-8 flex flex-col justify-between gap-5 sm:gap-6 shadow-xs">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-[var(--kb-crimson-bg)] text-[var(--kb-crimson-text)] px-3 py-1 text-xs font-bold uppercase tracking-wider">
                <span className="h-2 w-2 rounded-full bg-[var(--kb-crimson)] animate-pulse" />
                {scorecard ? `LIVE • Innings ${scorecard.currentInnings}` : 'LIVE MATCH CENTRE'}
              </span>
              <div className="animate-float-slow hidden sm:block">
                <SpinningCricketBall className="h-10 w-10 drop-shadow-sm" />
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--kb-text)] leading-[1.12]">
              {scorecard?.title ?? 'Krikbuzz Live Match Centre'}
            </h1>

            <p className="text-base text-[var(--kb-muted)] leading-relaxed max-w-2xl">
              {runsNeeded !== null && scorecard?.status === 'live' ? (
                <>
                  <strong className="text-[var(--kb-primary)] font-semibold">
                    {activeInn?.battingTeam} need {runsNeeded} runs from {ballsRemaining} balls
                  </strong>{' '}
                  to chase down {scorecard.innings1.battingTeam}’s {scorecard.innings1.runs}/
                  {scorecard.innings1.wickets}.
                </>
              ) : scorecard?.resultText ? (
                <strong className="text-[var(--kb-primary)] font-semibold">
                  {scorecard.resultText}
                </strong>
              ) : (
                'Sub-second ball-by-ball cricket telemetry with ordered WebSocket replay, over-by-over predictions, moderated fan chat, and grounded Gemini AI insights.'
              )}
            </p>
          </div>

          <div className="space-y-4 sm:space-y-5">
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
              <Link
                to="/live"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--kb-primary)] px-6 py-3 text-sm font-semibold text-[var(--kb-on-primary)] hover:bg-[var(--kb-primary-hover)] transition"
              >
                Open Live Match Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3">
                <Link
                  to="/scorecard"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--kb-border)] bg-[var(--kb-card)] px-4 sm:px-5 py-2.5 sm:py-3 text-sm font-semibold text-[var(--kb-primary)] hover:bg-[var(--kb-low)] transition"
                >
                  Full Scorecard
                </Link>
                <Link
                  to="/predictions"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--kb-border)] bg-[var(--kb-card)] px-4 sm:px-5 py-2.5 sm:py-3 text-sm font-semibold text-[var(--kb-text)] hover:bg-[var(--kb-low)] transition"
                >
                  Predict &amp; Chat
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-4 border-t border-[var(--kb-border)]/60 text-xs sm:text-sm">
              <div>
                <div className="font-display font-bold text-[var(--kb-text)]">&lt; 1 sec</div>
                <div className="text-[var(--kb-muted)]">WebSocket Fan-Out</div>
              </div>
              <div>
                <div className="font-display font-bold text-[var(--kb-text)]">Seq Replay</div>
                <div className="text-[var(--kb-muted)]">Zero Missed Balls</div>
              </div>
              <div>
                <div className="font-display font-bold text-[var(--kb-text)]">Gemini AI</div>
                <div className="text-[var(--kb-muted)]">Grounded Match Q&amp;A</div>
              </div>
            </div>
          </div>
        </article>

        {/* Live Match Snapshot Card */}
        <article className="lg:col-span-5 rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-6 flex flex-col justify-between gap-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-[var(--kb-border)]/60 pb-3">
            <div className="flex items-center gap-1 rounded-full bg-[var(--kb-container)] p-1 border border-[var(--kb-border)]/50">
              <button
                type="button"
                onClick={() => setPreviewTab('score')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  previewTab === 'score'
                    ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]'
                    : 'text-[var(--kb-muted)]'
                }`}
              >
                Live Score
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('leaders')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  previewTab === 'leaders'
                    ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]'
                    : 'text-[var(--kb-muted)]'
                }`}
              >
                Leaderboard
              </button>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--kb-primary)]">
              <span
                className={`h-2 w-2 rounded-full ${
                  wsStatus === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {wsStatus === 'connected' ? 'LIVE' : 'SYNCING'}
            </span>
          </div>

          {previewTab === 'score' ? (
            loading && !scorecard ? (
              <div className="space-y-3 animate-pulse">
                <div className="h-4 w-44 bg-[var(--kb-container)] rounded" />
                <div className="h-10 w-36 bg-[var(--kb-container)] rounded" />
                <div className="h-16 bg-[var(--kb-low)] rounded-xl" />
              </div>
            ) : scorecard && activeInn ? (
              <>
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="text-xs font-semibold text-[var(--kb-muted)]">
                      Innings {scorecard.currentInnings} · {activeInn.battingTeam}
                    </div>
                    <div className="font-display text-4xl font-bold text-[var(--kb-primary)] tabular-nums mt-0.5">
                      <AnimatedNumber value={activeInn.runs} />/{activeInn.wickets}
                      <span className="ml-2 font-mono-stat text-base font-normal text-[var(--kb-muted)]">
                        ({activeInn.overs}/{scorecard.oversLimit})
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[var(--kb-muted)]">CRR</div>
                    <div className="font-mono-stat text-lg font-bold text-[var(--kb-text)]">
                      {activeInn.runRate.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-pitch)] p-3">
                    <div className="text-[11px] font-semibold uppercase text-[var(--kb-muted)]">
                      Top Batter
                    </div>
                    <div className="font-semibold text-[var(--kb-text)] truncate mt-0.5">
                      {topBatter ? `${topBatter.name} (${topBatter.runs})` : 'Waiting...'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] p-3">
                    <div className="text-[11px] font-semibold uppercase text-[var(--kb-muted)]">
                      Top Bowler
                    </div>
                    <div className="font-semibold text-[var(--kb-text)] truncate mt-0.5">
                      {topBowler
                        ? `${topBowler.name} (${topBowler.wickets}/${topBowler.runs})`
                        : 'Waiting...'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[var(--kb-muted)]">Recent 6</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {recentBalls.length === 0 ? (
                      <span className="text-xs text-[var(--kb-muted)]">Starting...</span>
                    ) : (
                      recentBalls.map((b) => (
                        <span
                          key={b.seq}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-mono-stat text-xs font-bold ${
                            b.is_wicket
                              ? 'bg-[var(--kb-crimson)] text-white'
                              : b.runs === 6
                              ? 'bg-[var(--kb-amber)] text-white'
                              : b.runs === 4
                              ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]'
                              : 'bg-[var(--kb-card)] border border-[var(--kb-border)] text-[var(--kb-text)]'
                          }`}
                        >
                          {b.is_wicket ? 'W' : b.extra_type === 'wide' ? 'Wd' : b.runs}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--kb-muted)]">Connecting to live match stream...</p>
            )
          ) : (
            <div className="space-y-2 py-1">
              {leaderboard.length === 0 ? (
                <p className="text-sm text-[var(--kb-muted)]">
                  No overs scored yet. Lock a prediction to lead!
                </p>
              ) : (
                leaderboard.slice(0, 4).map((entry, idx) => (
                  <div
                    key={entry.userId}
                    className="flex items-center justify-between rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-[var(--kb-text)]">
                      #{idx + 1} {entry.name}
                    </span>
                    <span className="font-mono-stat font-bold text-[var(--kb-primary)]">
                      {entry.totalPoints} pts
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 text-sm">
            <Link
              to="/live"
              className="rounded-full bg-[var(--kb-primary)] py-2.5 text-center font-semibold text-[var(--kb-on-primary)] hover:bg-[var(--kb-primary-hover)] transition"
            >
              Live Feed
            </Link>
            <Link
              to="/ask"
              className="rounded-full border border-[var(--kb-border)] bg-[var(--kb-card)] py-2.5 text-center font-semibold text-[var(--kb-text)] hover:bg-[var(--kb-low)] transition"
            >
              Ask Match AI
            </Link>
          </div>
        </article>
      </section>

      {/* 4 Key Match Metrics */}
      <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Balls Tracked', value: balls.length, icon: Activity },
          { label: 'Boundaries (4s & 6s)', value: totalBoundaries, icon: Zap },
          { label: 'Wickets Fallen', value: totalWickets, icon: Radio },
          { label: 'Ranked Predictors', value: leaderboard.length, icon: Trophy },
        ].map(({ label, value, icon: Icon }) => (
          <StaggerItem key={label}>
            <motion.div
              whileHover={{ y: -2 }}
              className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-4 flex items-center gap-3.5 shadow-xs"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--kb-pitch)] text-[var(--kb-primary)] shrink-0">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <div className="font-display text-2xl font-bold text-[var(--kb-text)] tabular-nums">
                  <AnimatedNumber value={value} />
                </div>
                <div className="text-xs font-medium text-[var(--kb-muted)]">{label}</div>
              </div>
            </motion.div>
          </StaggerItem>
        ))}
      </StaggerGrid>

      {/* Dynamic Fixtures List + Dynamic Squads */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[var(--kb-text)]">
              Server Matches ({matches.length})
            </h2>
            <span className="text-xs text-[var(--kb-muted)]">GET /api/matches</span>
          </div>
          {matches.length === 0 ? (
            <p className="text-sm text-[var(--kb-muted)]">Loading matches...</p>
          ) : (
            <div className="space-y-2.5">
              {matches.map((m) => {
                const isSelected = m.id === matchId;
                const sc = m.scorecard;
                const inn = sc
                  ? sc.currentInnings === 2
                    ? sc.innings2
                    : sc.innings1
                  : null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMatchId(m.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition ${
                      isSelected
                        ? 'border-[var(--kb-primary)] bg-[var(--kb-pitch)]'
                        : 'border-[var(--kb-border)]/60 bg-[var(--kb-low)] hover:border-[var(--kb-primary)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold uppercase text-[var(--kb-primary)]">
                        {m.status}
                      </span>
                      <span className="font-mono-stat text-[var(--kb-muted)]">
                        {m.overs_limit} ov
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-[var(--kb-text)]">{m.title}</div>
                    {inn && (
                      <div className="font-mono-stat text-xs text-[var(--kb-muted)] mt-1">
                        {inn.battingTeam}: {inn.runs}/{inn.wickets} ({inn.overs} ov)
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-lg font-bold text-[var(--kb-text)]">
              <Users className="h-5 w-5 text-[var(--kb-primary)]" />
              Active Players (Live Data)
            </div>
            <div className="flex gap-1 rounded-full bg-[var(--kb-container)] p-1 border border-[var(--kb-border)]/50">
              <button
                type="button"
                onClick={() => setSquadTab(1)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  squadTab === 1
                    ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]'
                    : 'text-[var(--kb-muted)]'
                }`}
              >
                {scorecard?.teamA ?? 'Team A'}
              </button>
              <button
                type="button"
                onClick={() => setSquadTab(2)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  squadTab === 2
                    ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)]'
                    : 'text-[var(--kb-muted)]'
                }`}
              >
                {scorecard?.teamB ?? 'Team B'}
              </button>
            </div>
          </div>

          {dynamicPlayers.length === 0 ? (
            <p className="text-sm text-[var(--kb-muted)] py-4">
              Waiting for deliveries in this innings to populate player statistics...
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {dynamicPlayers.map((p, idx) => (
                <div
                  key={`${p.name}-${idx}`}
                  className="rounded-xl border border-[var(--kb-border)]/60 bg-[var(--kb-low)] p-3"
                >
                  <div className="font-semibold text-[var(--kb-text)] truncate">{p.name}</div>
                  <div className="flex items-center justify-between mt-1 text-[var(--kb-muted)]">
                    <span>{p.role}</span>
                    <span className="font-mono-stat font-bold text-[var(--kb-primary)]">
                      {p.stat}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Match Centre Directory */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            to: '/live',
            title: 'Live Match Centre',
            desc: 'Broadcast scoreboard & filterable ball-by-ball commentary.',
            icon: Radio,
          },
          {
            to: '/scorecard',
            title: 'Full Scorecard',
            desc: 'Complete batting/bowling tables & over-by-over run chart.',
            icon: BarChart3,
          },
          {
            to: '/predictions',
            title: 'Over Predictions',
            desc: 'Predict 0–5, 6–10, or 11+ runs & climb the leaderboard.',
            icon: Trophy,
          },
          {
            to: '/ask',
            title: 'Fan Chat & Ask AI',
            desc: 'Moderated live chat & grounded Gemini Q&A with voice.',
            icon: Sparkles,
          },
        ].map(({ to, title, desc, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 hover:border-[var(--kb-primary)] transition space-y-2 shadow-xs"
          >
            <Icon className="h-5 w-5 text-[var(--kb-primary)]" />
            <h3 className="font-display text-base font-bold text-[var(--kb-text)] group-hover:text-[var(--kb-primary)]">
              {title}
            </h3>
            <p className="text-xs text-[var(--kb-muted)] leading-relaxed">{desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
};
