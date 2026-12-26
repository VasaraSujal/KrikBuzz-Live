import { useEffect, useRef, useState } from 'react';
import type { BallRecord, ChatMessage, InningsSummary, LeaderboardEntry, MatchScorecard } from '../types';

export type WsStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface UseMatchSocketOptions {
  matchId: string;
  lastSeqRef: React.MutableRefObject<number>;
  onBall: (ball: BallRecord, scorecard?: MatchScorecard) => void;
  onCommentary: (seq: number, commentary: string) => void;
  onChat: (message: ChatMessage) => void;
  onLeaderboard: (leaderboard: LeaderboardEntry[]) => void;
  onInningsSummary: (innings: number, summary: InningsSummary) => void;
  onMatchReset: (scorecard: MatchScorecard) => void;
}

export function useMatchSocket({
  matchId,
  lastSeqRef,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
  onInningsSummary,
  onMatchReset,
}: UseMatchSocketOptions) {
  const [status, setStatus] = useState<WsStatus>('connecting');
  const retryRef = useRef(0);

  const callbacksRef = useRef({
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onMatchReset,
  });
  callbacksRef.current = {
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onMatchReset,
  };

  useEffect(() => {
    let ws: WebSocket | null = null;
    let timer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      if (!navigator.onLine) {
        setStatus('offline');
        timer = window.setTimeout(connect, 3000);
        return;
      }

      setStatus(retryRef.current > 0 ? 'reconnecting' : 'connecting');
      const envWs = (import.meta.env.VITE_WS_URL ?? '').replace(/\/+$/, '');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const baseWs = envWs || `${proto}//${window.location.host}`;
      const url = `${baseWs}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (disposed) {
          ws?.close();
          return;
        }
        retryRef.current = 0;
        setStatus('connected');
      };

      ws.onerror = () => {
        // Handled cleanly by onclose reconnect logic
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'ball') {
            if (typeof msg.seq === 'number' && msg.seq > lastSeqRef.current) {
              lastSeqRef.current = msg.seq;
            }
            callbacksRef.current.onBall(msg.ball ?? msg, msg.scorecard);
          } else if (msg.type === 'commentary') {
            callbacksRef.current.onCommentary(msg.seq, msg.commentary);
          } else if (msg.type === 'chat') {
            callbacksRef.current.onChat(msg.message);
          } else if (msg.type === 'leaderboard') {
            callbacksRef.current.onLeaderboard(msg.leaderboard);
          } else if (msg.type === 'innings_summary') {
            callbacksRef.current.onInningsSummary(msg.innings, msg.summary);
          } else if (msg.type === 'match_reset') {
            lastSeqRef.current = 0;
            callbacksRef.current.onMatchReset(msg.scorecard);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        const delay = Math.min(5000, 600 * Math.pow(1.5, retryRef.current));
        retryRef.current += 1;
        setStatus(navigator.onLine ? 'reconnecting' : 'offline');
        timer = window.setTimeout(connect, delay);
      };
    };

    const handleOnline = () => {
      if (ws?.readyState !== WebSocket.OPEN) {
        if (timer) clearTimeout(timer);
        connect();
      }
    };
    const handleOffline = () => setStatus('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    // Slight defer avoids aborting handshake during React StrictMode double-mount
    timer = window.setTimeout(connect, 50);

    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (timer) clearTimeout(timer);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [matchId, lastSeqRef]);

  return status;
}
