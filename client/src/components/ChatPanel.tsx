import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { AuthUser, ChatMessage } from '../types';

interface ChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  user: AuthUser | null;
  onRequireAuth: () => void;
}

const QUICK_CHEERS = ['🔥 What a shot!', '👏 Brilliant bowling!', '🏏 Game on!'];

export const ChatPanel: React.FC<ChatPanelProps> = ({
  matchId,
  messages,
  user,
  onRequireAuth,
}) => {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (msgText: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    const trimmed = msgText.trim();
    if (!trimmed) return;
    setError(null);
    setSending(true);
    try {
      await api.sendChat(matchId, trimmed);
      setText('');
    } catch (err) {
      setError((err as Error).message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-4 sm:p-5 h-[calc(100dvh-250px)] min-h-[380px] max-h-[540px] lg:h-[520px] shadow-xs">
      <div className="flex items-center justify-between pb-3 border-b border-[var(--kb-border)]/60">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[var(--kb-primary)]" />
          <h3 className="font-display text-base font-bold text-[var(--kb-text)]">Pavilion Chat</h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--kb-pitch)] px-3 py-1 text-xs font-semibold text-[var(--kb-primary)]">
          <ShieldCheck className="h-3.5 w-3.5" /> AI Moderated · 5/10s
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 py-3 pr-1" aria-live="polite">
        {messages.length === 0 ? (
          <p className="text-center text-sm text-[var(--kb-muted)] mt-16">
            Pavilion is quiet... drop the first cheer!
          </p>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((m) => {
              const isOwn = user?.id === m.user_id;
              const initials = m.user_name.slice(0, 2).toUpperCase();
              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 ${
                    isOwn
                      ? 'border-[var(--kb-primary)]/40 bg-[var(--kb-pitch)]'
                      : 'border-[var(--kb-border)]/60 bg-[var(--kb-low)]'
                  }`}
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--kb-container)] text-xs font-bold text-[var(--kb-primary)]">
                    {initials}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--kb-primary)] truncate">
                        {m.user_name}
                      </span>
                      <span className="font-mono-stat text-[11px] text-[var(--kb-muted)]">
                        {new Date(m.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--kb-text)] break-words mt-0.5">{m.text}</p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="flex flex-wrap gap-1.5 pb-2.5">
        {QUICK_CHEERS.map((cheer) => (
          <button
            key={cheer}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(cheer)}
            className="rounded-full border border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] hover:border-[var(--kb-primary)] px-3 py-1 text-xs font-medium transition"
          >
            {cheer}
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="mb-2.5 rounded-xl bg-[var(--kb-crimson-bg)] border border-[var(--kb-crimson)]/40 px-3 py-2 text-xs text-[var(--kb-crimson-text)]"
        >
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(text);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={user ? 'Cheer with the fans...' : 'Sign in to join chat'}
          aria-label="Chat message"
          className="flex-1 min-w-0 rounded-full border border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] placeholder-[var(--kb-muted)] px-4 py-2.5 text-sm focus:border-[var(--kb-primary)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending}
          aria-label="Send chat message"
          className="inline-flex items-center justify-center rounded-full bg-[var(--kb-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--kb-on-primary)] hover:bg-[var(--kb-primary-hover)] disabled:opacity-60 transition"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
