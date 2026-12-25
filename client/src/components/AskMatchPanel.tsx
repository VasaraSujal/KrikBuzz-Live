import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Sparkles, Send } from 'lucide-react';
import { api } from '../api';

interface AskMatchPanelProps {
  matchId: string;
}

interface QaItem {
  id: number;
  question: string;
  answer: string;
}

const SUGGESTIONS = [
  'Who is the top scorer?',
  'What is the current score and run rate?',
  'Who has taken the most wickets?',
  'What is the target?',
];

export const AskMatchPanel: React.FC<AskMatchPanelProps> = ({ matchId }) => {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<QaItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  const submitQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setError(null);
    setLoading(true);
    try {
      const res = await api.askMatch(matchId, trimmed);
      setHistory((prev) => [{ id: Date.now(), question: trimmed, answer: res.answer }, ...prev]);
      setQuestion('');
    } catch (err) {
      setError((err as Error).message || 'Failed to get answer');
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError('Voice recognition is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    setListening(true);

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      setQuestion(transcript);
      setListening(false);
      if (transcript) void submitQuestion(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      setError('Could not capture voice input. Try typing your question.');
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  return (
    <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-5 space-y-4 shadow-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--kb-primary)]" />
          <h3 className="font-display text-base font-bold text-[var(--kb-text)]">
            Ask the Match AI
          </h3>
        </div>
        <span className="text-xs font-semibold text-[var(--kb-muted)]">Grounded in live DB</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => void submitQuestion(s)}
            className="rounded-full border border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] hover:border-[var(--kb-primary)] px-3 py-1.5 text-xs font-medium transition"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about scores, batters, bowlers..."
          aria-label="Ask the match question"
          className="flex-1 min-w-0 rounded-full border border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] placeholder-[var(--kb-muted)] px-4 py-2.5 text-sm focus:border-[var(--kb-primary)] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleVoiceInput}
          aria-label="Voice input"
          title="Ask with voice"
          className={`rounded-full px-3.5 py-2.5 border transition ${
            listening
              ? 'border-[var(--kb-crimson)] bg-[var(--kb-crimson-bg)] text-[var(--kb-crimson-text)] animate-pulse'
              : 'border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] hover:border-[var(--kb-primary)]'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <button
          type="submit"
          disabled={loading}
          aria-label="Ask AI"
          className="inline-flex items-center justify-center rounded-full bg-[var(--kb-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--kb-on-primary)] hover:bg-[var(--kb-primary-hover)] disabled:opacity-60 transition"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {loading && (
        <p className="text-sm text-[var(--kb-primary)] animate-pulse">
          Analyzing live match stats...
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--kb-crimson-bg)] border border-[var(--kb-crimson)]/40 px-3.5 py-2 text-xs text-[var(--kb-crimson-text)]"
        >
          {error}
        </p>
      )}

      {history.length > 0 && (
        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1" aria-live="polite">
          <AnimatePresence initial={false}>
            {history.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.22 }}
                className="rounded-xl border border-[var(--kb-primary)]/40 bg-[var(--kb-pitch)] p-3.5 space-y-1.5"
              >
                <div className="text-xs font-bold text-[var(--kb-primary)]">Q: {item.question}</div>
                <div className="text-sm text-[var(--kb-text)] leading-relaxed">{item.answer}</div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
