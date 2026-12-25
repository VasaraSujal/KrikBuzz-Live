import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, storeAuth } from '../api';
import { useMatch } from '../context/MatchContext';

export const AuthPage: React.FC = () => {
  const { setUser } = useMatch();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/live';

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.signup(email, password, name);
      storeAuth(res.token, res.user);
      setUser(res.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-[var(--kb-border)]/70 bg-[var(--kb-card)] p-6 sm:p-7 space-y-5 shadow-xs">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--kb-text)]">
            {mode === 'login' ? 'Sign in to Krikbuzz Live' : 'Create a Fan Account'}
          </h1>
          <p className="text-sm text-[var(--kb-muted)] mt-1">
            Required for submitting over predictions and joining fan chat.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-full bg-[var(--kb-container)] border border-[var(--kb-border)]/60 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-full py-2 text-sm font-semibold transition ${
              mode === 'login'
                ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)] shadow-xs'
                : 'text-[var(--kb-muted)] hover:text-[var(--kb-text)]'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`rounded-full py-2 text-sm font-semibold transition ${
              mode === 'signup'
                ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)] shadow-xs'
                : 'text-[var(--kb-muted)] hover:text-[var(--kb-text)]'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-[var(--kb-text)] mb-1">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav"
                className="w-full rounded-xl border border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] px-3.5 py-2.5 text-sm focus:border-[var(--kb-primary)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--kb-text)] mb-1">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="fan@krikbuzz.live"
              className="w-full rounded-xl border border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] px-3.5 py-2.5 text-sm focus:border-[var(--kb-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-[var(--kb-text)] mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-[var(--kb-border)] bg-[var(--kb-low)] text-[var(--kb-text)] px-3.5 py-2.5 text-sm focus:border-[var(--kb-primary)] focus:outline-none"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--kb-crimson-bg)] border border-[var(--kb-crimson)]/40 px-3.5 py-2 text-xs text-[var(--kb-crimson-text)]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[var(--kb-primary)] py-3 text-sm font-semibold text-[var(--kb-on-primary)] hover:bg-[var(--kb-primary-hover)] disabled:opacity-60 transition"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Log In' : 'Create Account'}
          </button>
        </form>

        <div className="rounded-xl bg-[var(--kb-low)] border border-[var(--kb-border)]/60 p-3.5 text-xs text-[var(--kb-muted)] space-y-1">
          <p className="font-semibold text-[var(--kb-text)]">Demo Credentials:</p>
          <p>
            Fan: <code className="font-mono-stat text-[var(--kb-primary)]">fan@krikbuzz.live</code> /{' '}
            <code className="font-mono-stat text-[var(--kb-primary)]">fan123</code>
          </p>
          <p>
            Admin: <code className="font-mono-stat text-[var(--kb-amber)]">admin@krikbuzz.live</code> /{' '}
            <code className="font-mono-stat text-[var(--kb-amber)]">admin123</code>
          </p>
        </div>
      </div>
    </div>
  );
};
