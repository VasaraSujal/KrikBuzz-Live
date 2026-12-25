import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { PageTransition } from './MotionPrimitives';
import {
  Bell,
  LogIn,
  LogOut,
  Play,
  Shield,
  Home,
  Radio,
  BarChart3,
  Trophy,
  MessageSquare,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import { api } from '../api';
import { useMatch } from '../context/MatchContext';
import { useTheme } from '../context/ThemeContext';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home & Hub', short: 'Home', icon: Home, end: true },
  { to: '/live', label: 'Live Centre', short: 'Live', icon: Radio, end: false },
  { to: '/scorecard', label: 'Scorecard', short: 'Score', icon: BarChart3, end: false },
  { to: '/predictions', label: 'Predictions', short: 'Predict', icon: Trophy, end: false },
  { to: '/chat', label: 'Fan Chat', short: 'Chat', icon: MessageSquare, end: false },
  { to: '/ask', label: 'Ask AI', short: 'Ask AI', icon: Sparkles, end: false },
];

export const Layout: React.FC = () => {
  const { matchId, user, logout, scorecard, wsStatus } = useMatch();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  const activeInn = scorecard
    ? scorecard.currentInnings === 2
      ? scorecard.innings2
      : scorecard.innings1
    : null;

  const handleEnablePush = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushMsg('Push notifications are not supported in this browser.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushMsg('Notification permission denied.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const { publicKey } = await api.getPushKey(matchId);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      await api.subscribePush(matchId, sub.toJSON());
      setPushEnabled(true);
      setPushMsg('Wicket alerts enabled.');
    } catch {
      setPushMsg('Could not enable push alerts.');
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col text-[var(--kb-text)] pb-20 lg:pb-0 transition-colors duration-200">
      {/* Subtle Stadium Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/stadium-bg.jpg')" }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 bg-[#F7FAF5]/93 dark:bg-[#08100D]/92 backdrop-blur-[1px] transition-colors duration-200"
      />

      {/* Shared Editorial Masthead */}
      <header className="sticky top-0 z-40 border-b border-[var(--kb-border)]/70 bg-[var(--kb-card)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 h-14 sm:h-16">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
            <span className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[var(--kb-primary)] text-[var(--kb-on-primary)] font-display font-bold text-xs sm:text-sm shadow-xs shrink-0">
              K
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight leading-none text-[var(--kb-text)] truncate">
                Krikbuzz Live
              </span>
              <span className="hidden sm:block text-[11px] font-semibold text-[var(--kb-muted)]">
                {scorecard ? `${scorecard.oversLimit}-Over Match Centre` : 'Editorial Match Centre'}
              </span>
            </div>
          </Link>

          {/* Tactile Pill Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-[var(--kb-container)] border border-[var(--kb-border)]/60"
          >
            {NAV_ITEMS.map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `px-4 py-1.5 rounded-full text-xs font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-[var(--kb-primary)] text-[var(--kb-on-primary)] shadow-xs'
                      : 'text-[var(--kb-muted)] hover:text-[var(--kb-text)] hover:bg-[var(--kb-card)]'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {activeInn && (
              <Link
                to="/live"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--kb-crimson-bg)] text-[var(--kb-crimson-text)] text-xs font-bold font-mono-stat"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    wsStatus === 'connected' ? 'bg-[var(--kb-crimson)] animate-pulse' : 'bg-amber-500'
                  }`}
                />
                <span>
                  {activeInn.battingTeam.slice(0, 3).toUpperCase()} {activeInn.runs}/
                  {activeInn.wickets} ({activeInn.overs})
                </span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
              className="inline-flex items-center justify-center rounded-full border border-[var(--kb-border)] bg-[var(--kb-card)] p-2 text-[var(--kb-muted)] hover:text-[var(--kb-text)] transition"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleEnablePush}
              aria-label="Enable wicket push notifications"
              title="Wicket Alerts"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                pushEnabled
                  ? 'border-[var(--kb-primary)] bg-[var(--kb-pitch)] text-[var(--kb-primary)]'
                  : 'border-[var(--kb-border)] bg-[var(--kb-card)] text-[var(--kb-muted)] hover:text-[var(--kb-text)]'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{pushEnabled ? 'Alerts On' : 'Alerts'}</span>
            </button>

            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => void api.simulateBall(matchId)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--kb-amber)] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 transition"
              >
                <Play className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Simulate</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--kb-border)] bg-[var(--kb-low)] px-3 py-1.5 text-xs font-semibold text-[var(--kb-text)]">
                  {user.role === 'admin' && <Shield className="h-3.5 w-3.5 text-amber-500" />}
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Log out"
                  className="rounded-full border border-[var(--kb-border)] bg-[var(--kb-card)] p-2 text-[var(--kb-muted)] hover:text-[var(--kb-text)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--kb-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--kb-on-primary)] hover:bg-[var(--kb-primary-hover)] transition"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Live Score Sub-bar */}
      {activeInn && (
        <div className="sm:hidden border-b border-[var(--kb-border)]/60 bg-[var(--kb-low)] px-3 py-1.5 flex items-center justify-between text-xs">
          <Link to="/live" className="inline-flex items-center gap-1.5 font-bold text-[var(--kb-text)]">
            <span
              className={`w-2 h-2 rounded-full ${
                wsStatus === 'connected' ? 'bg-[var(--kb-crimson)] animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span>{activeInn.battingTeam}</span>
            <span className="font-mono-stat text-[var(--kb-primary)]">
              {activeInn.runs}/{activeInn.wickets} ({activeInn.overs} ov)
            </span>
          </Link>
          <Link to="/live" className="font-semibold text-[var(--kb-primary)]">
            Live →
          </Link>
        </div>
      )}

      {pushMsg && (
        <div className="mx-auto max-w-[1360px] w-full px-4 sm:px-6 pt-3">
          <div className="rounded-2xl border border-[var(--kb-border)] bg-[var(--kb-card)] px-4 py-2.5 text-xs text-[var(--kb-text)] flex items-center justify-between shadow-xs">
            <span>{pushMsg}</span>
            <button
              type="button"
              onClick={() => setPushMsg(null)}
              className="text-[var(--kb-muted)] hover:text-[var(--kb-text)] font-semibold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Page Content */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <PageTransition key={location.pathname}>
            <Outlet />
          </PageTransition>
        </AnimatePresence>
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[var(--kb-border)]/70 bg-[var(--kb-card)]/95 mt-10">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-6 border-b border-[var(--kb-border)]/60">
            <div className="space-y-2.5">
              <Link to="/" className="inline-flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--kb-primary)] font-display font-bold text-[var(--kb-on-primary)] text-xs">
                  K
                </span>
                <span className="font-display text-base font-bold text-[var(--kb-text)]">
                  Krikbuzz Live
                </span>
              </Link>
              <p className="text-xs text-[var(--kb-muted)] leading-relaxed">
                Editorial real-time cricket telemetry, ordered WebSocket replay, over predictions,
                and grounded Gemini match Q&amp;A.
              </p>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kb-primary)]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    wsStatus === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                {wsStatus === 'connected' ? 'Live Telemetry Connected' : 'Syncing Stream'}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--kb-text)]">
                Match Centre
              </h3>
              <ul className="space-y-1.5 text-xs text-[var(--kb-muted)]">
                <li><Link to="/" className="hover:text-[var(--kb-primary)]">Home &amp; Hub</Link></li>
                <li><Link to="/live" className="hover:text-[var(--kb-primary)]">Live Centre</Link></li>
                <li><Link to="/scorecard" className="hover:text-[var(--kb-primary)]">Full Scorecard</Link></li>
                <li><Link to="/predictions" className="hover:text-[var(--kb-primary)]">Over Predictions</Link></li>
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--kb-text)]">
                Fan Hub &amp; AI
              </h3>
              <ul className="space-y-1.5 text-xs text-[var(--kb-muted)]">
                <li><Link to="/chat" className="hover:text-[var(--kb-primary)]">Moderated Fan Chat</Link></li>
                <li><Link to="/ask" className="hover:text-[var(--kb-primary)]">Ask Match AI</Link></li>
                <li><span>Offline PWA Scorecard</span></li>
                <li><span>VAPID Wicket Alerts</span></li>
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--kb-text)]">
                Account &amp; Demo
              </h3>
              <ul className="space-y-1.5 text-xs text-[var(--kb-muted)]">
                <li>
                  <Link to="/login" className="hover:text-[var(--kb-primary)]">
                    {user ? `Signed in as ${user.name}` : 'Sign In / Create Account'}
                  </Link>
                </li>
                <li>Fan: <code className="font-mono-stat">fan@krikbuzz.live</code></li>
                <li>Admin: <code className="font-mono-stat">admin@krikbuzz.live</code></li>
              </ul>
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--kb-muted)]">
            <span>© {new Date().getFullYear()} Krikbuzz Live · Editorial Match Centre</span>
            <span>PostgreSQL · Redis Pub/Sub · WebSockets · Gemini AI</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Pill Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--kb-border)] bg-[var(--kb-card)]/95 backdrop-blur grid grid-cols-6 px-1 py-1.5"
      >
        {NAV_ITEMS.map(({ to, short, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 rounded-full py-1 text-[10px] font-semibold ${
                isActive ? 'text-[var(--kb-primary)]' : 'text-[var(--kb-muted)]'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span className="truncate">{short}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
