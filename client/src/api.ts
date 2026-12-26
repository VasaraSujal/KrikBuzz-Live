import type { AuthUser, BallRecord, ChatMessage, LeaderboardEntry, MatchScorecard } from './types';

const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';
const OFFLINE_CACHE_KEY = 'krikbuzz_offline_snapshot';

export function getStoredAuth(): { token: string | null; user: AuthUser | null } {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return { token: null, user: null };
  try {
    return { token, user: JSON.parse(rawUser) as AuthUser };
  } catch {
    return { token: null, user: null };
  }
}

export function storeAuth(token: string, user: AuthUser): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function saveOfflineSnapshot(matchId: string, scorecard: MatchScorecard, balls: BallRecord[]): void {
  try {
    localStorage.setItem(
      `${OFFLINE_CACHE_KEY}:${matchId}`,
      JSON.stringify({ scorecard, balls: balls.slice(-30), savedAt: Date.now() })
    );
  } catch {
    // ignore quota errors
  }
}

export function loadOfflineSnapshot(
  matchId: string
): { scorecard: MatchScorecard; balls: BallRecord[]; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(`${OFFLINE_CACHE_KEY}:${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const { token } = getStoredAuth();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const api = {
  signup: (email: string, password: string, name: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),

  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMatches: () =>
    apiFetch<{
      matches: Array<{
        id: string;
        title: string;
        team_a: string;
        team_b: string;
        status: 'upcoming' | 'live' | 'completed';
        current_innings: number;
        overs_limit: number;
        scorecard: MatchScorecard | null;
      }>;
    }>('/api/matches'),

  getMatch: (matchId: string) =>
    apiFetch<{ match: { innings1_summary?: unknown; innings2_summary?: unknown }; scorecard: MatchScorecard }>(
      `/api/matches/${matchId}`
    ),

  getBalls: (matchId: string, since = 0) =>
    apiFetch<{ balls: BallRecord[] }>(`/api/matches/${matchId}/balls?since=${since}`),

  submitPrediction: (matchId: string, innings: number, over: number, bucket: '0-5' | '6-10' | '11+') =>
    apiFetch<{ prediction: unknown }>(`/api/matches/${matchId}/predictions`, {
      method: 'POST',
      body: JSON.stringify({ innings, over, bucket }),
    }),

  getLeaderboard: (matchId: string) =>
    apiFetch<{ leaderboard: LeaderboardEntry[] }>(`/api/matches/${matchId}/leaderboard`),

  getChat: (matchId: string) =>
    apiFetch<{ messages: ChatMessage[] }>(`/api/matches/${matchId}/chat`),

  sendChat: (matchId: string, text: string) =>
    apiFetch<{ message: ChatMessage }>(`/api/matches/${matchId}/chat`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  askMatch: (matchId: string, question: string) =>
    apiFetch<{ answer: string }>(`/api/matches/${matchId}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  simulateBall: (matchId: string) =>
    apiFetch<{ ball: BallRecord; scorecard: MatchScorecard }>(`/api/matches/${matchId}/simulate`, {
      method: 'POST',
    }),

  getPushKey: (matchId: string) =>
    apiFetch<{ publicKey: string }>(`/api/matches/${matchId}/push-key`),

  subscribePush: (matchId: string, subscription: PushSubscriptionJSON) =>
    apiFetch<{ subscribed: boolean }>(`/api/matches/${matchId}/push-subscribe`, {
      method: 'POST',
      body: JSON.stringify(subscription),
    }),
};
