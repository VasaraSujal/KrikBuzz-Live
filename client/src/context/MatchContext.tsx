import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, clearAuth, getStoredAuth, loadOfflineSnapshot, saveOfflineSnapshot } from '../api';
import { useMatchSocket, type WsStatus } from '../hooks/useMatchSocket';
import type {
  AuthUser,
  BallRecord,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  MatchScorecard,
} from '../types';

export interface MatchListItem {
  id: string;
  title: string;
  team_a: string;
  team_b: string;
  status: 'upcoming' | 'live' | 'completed';
  current_innings: number;
  overs_limit: number;
  scorecard: MatchScorecard | null;
}

interface MatchContextValue {
  matchId: string;
  setMatchId: (id: string) => void;
  matches: MatchListItem[];
  user: AuthUser | null;
  setUser: (user: AuthUser | null) => void;
  logout: () => void;
  scorecard: MatchScorecard | null;
  balls: BallRecord[];
  summaries: InningsSummary[];
  chatMessages: ChatMessage[];
  leaderboard: LeaderboardEntry[];
  loading: boolean;
  wsStatus: WsStatus;
}

const MatchContext = createContext<MatchContextValue | null>(null);

export const MatchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [matchId, setMatchId] = useState<string>('demo');
  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [user, setUser] = useState<AuthUser | null>(() => getStoredAuth().user);
  const [scorecard, setScorecard] = useState<MatchScorecard | null>(null);
  const [balls, setBalls] = useState<BallRecord[]>([]);
  const [summaries, setSummaries] = useState<InningsSummary[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const lastSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    lastSeqRef.current = 0;
    setLoading(true);
    setBalls([]);
    setSummaries([]);

    const initLoad = async () => {
      try {
        const [matchesRes, matchRes, chatRes, lbRes] = await Promise.all([
          api.getMatches().catch(() => ({ matches: [] })),
          api.getMatch(matchId),
          api.getChat(matchId),
          api.getLeaderboard(matchId),
        ]);
        if (!active) return;

        setMatches(matchesRes.matches);
        setScorecard(matchRes.scorecard);
        setChatMessages(chatRes.messages);
        setLeaderboard(lbRes.leaderboard);

        const loadedSummaries: InningsSummary[] = [];
        if (matchRes.match.innings1_summary) {
          loadedSummaries.push(matchRes.match.innings1_summary as InningsSummary);
        }
        if (matchRes.match.innings2_summary) {
          loadedSummaries.push(matchRes.match.innings2_summary as InningsSummary);
        }
        setSummaries(loadedSummaries);
      } catch {
        const cached = loadOfflineSnapshot(matchId);
        if (cached && active) {
          setScorecard(cached.scorecard);
          setBalls(cached.balls);
          lastSeqRef.current = cached.scorecard.lastSeq;
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void initLoad();
    return () => {
      active = false;
    };
  }, [matchId]);

  const handleBall = useCallback(
    (ball: BallRecord, nextScorecard?: MatchScorecard) => {
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) return prev;
        const updated = [...prev, ball];
        if (nextScorecard) {
          saveOfflineSnapshot(matchId, nextScorecard, updated);
        }
        return updated;
      });
      if (nextScorecard) {
        setScorecard(nextScorecard);
        setMatches((prev) =>
          prev.map((m) => (m.id === matchId ? { ...m, scorecard: nextScorecard } : m))
        );
      } else {
        void api.getMatch(matchId).then((r) => setScorecard(r.scorecard)).catch(() => {});
      }
    },
    [matchId]
  );

  const handleCommentary = useCallback((seq: number, commentary: string) => {
    setBalls((prev) => prev.map((b) => (b.seq === seq ? { ...b, commentary } : b)));
  }, []);

  const handleChat = useCallback((message: ChatMessage) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === message.id)) return prev;
      return [...prev.slice(-49), message];
    });
  }, []);

  const handleLeaderboard = useCallback((lb: LeaderboardEntry[]) => {
    setLeaderboard(lb);
  }, []);

  const handleInningsSummary = useCallback((_innings: number, summary: InningsSummary) => {
    setSummaries((prev) => [...prev.filter((s) => s.innings !== summary.innings), summary]);
  }, []);

  const handleMatchReset = useCallback((nextScorecard: MatchScorecard) => {
    setBalls([]);
    setSummaries([]);
    setLeaderboard([]);
    setScorecard(nextScorecard);
  }, []);

  const wsStatus = useMatchSocket({
    matchId,
    lastSeqRef,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onLeaderboard: handleLeaderboard,
    onInningsSummary: handleInningsSummary,
    onMatchReset: handleMatchReset,
  });

  const logout = useCallback(() => {
    clearAuth();
    setUser(null);
  }, []);

  return (
    <MatchContext.Provider
      value={{
        matchId,
        setMatchId,
        matches,
        user,
        setUser,
        logout,
        scorecard,
        balls,
        summaries,
        chatMessages,
        leaderboard,
        loading,
        wsStatus,
      }}
    >
      {children}
    </MatchContext.Provider>
  );
};

export function useMatch(): MatchContextValue {
  const ctx = useContext(MatchContext);
  if (!ctx) throw new Error('useMatch must be used inside MatchProvider');
  return ctx;
}
