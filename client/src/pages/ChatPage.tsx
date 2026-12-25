import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Clock, Radio } from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { ChatPanel } from '../components/ChatPanel';

export const ChatPage: React.FC = () => {
  const { matchId, chatMessages, user, scorecard, balls } = useMatch();
  const navigate = useNavigate();
  const activeInn = scorecard
    ? scorecard.currentInnings === 2
      ? scorecard.innings2
      : scorecard.innings1
    : null;
  const lastBall = balls[balls.length - 1];

  return (
    <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6 space-y-5">
      <div className="border-b border-[var(--kb-border)]/60 pb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--kb-text)]">Live Fan Chat</h1>
          <p className="text-sm text-[var(--kb-muted)] mt-0.5">
            Real-time match discussion with all connected fans.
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
          <ChatPanel
            matchId={matchId}
            messages={chatMessages}
            user={user}
            onRequireAuth={() => navigate('/login', { state: { from: '/chat' } })}
          />
        </div>

        <aside className="lg:col-span-4 space-y-4">
          {activeInn && (
            <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-2.5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--kb-primary)]">
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                Match Pulse
              </div>
              <div className="font-display text-xl font-bold text-[var(--kb-text)] tabular-nums">
                {activeInn.battingTeam}: {activeInn.runs}/{activeInn.wickets}{' '}
                <span className="font-mono-stat text-sm font-normal text-[var(--kb-muted)]">
                  ({activeInn.overs} ov)
                </span>
              </div>
              {lastBall && (
                <p className="text-sm text-[var(--kb-muted)] border-t border-[var(--kb-border)]/60 pt-2.5">
                  <span className="font-semibold text-[var(--kb-text)]">Last ball:</span>{' '}
                  {lastBall.commentary ?? `${lastBall.bowler} to ${lastBall.batsman}`}
                </p>
              )}
            </div>
          )}

          <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-3 text-sm shadow-xs">
            <h2 className="font-display text-base font-bold text-[var(--kb-text)]">
              Chat Guidelines
            </h2>
            <div className="flex items-start gap-2.5 text-[var(--kb-muted)]">
              <ShieldCheck className="h-4 w-4 text-[var(--kb-primary)] shrink-0 mt-0.5" />
              <p>
                Every message is checked by AI moderation. Abusive or toxic language is blocked
                automatically (HTTP 422).
              </p>
            </div>
            <div className="flex items-start gap-2.5 text-[var(--kb-muted)]">
              <Clock className="h-4 w-4 text-[var(--kb-primary)] shrink-0 mt-0.5" />
              <p>Rate limit: up to 5 messages per 10 seconds per account (HTTP 429).</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
