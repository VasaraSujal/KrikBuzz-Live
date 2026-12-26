import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { getBallsSince } from '../services/matchEngine.js';
import { matchBus, type MatchEventPayload } from '../services/redisBus.js';
import { registerWsClient } from '../services/simulator.js';

export function attachWebSocketHub(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '/ws', 'http://localhost');
    const matchId = url.searchParams.get('matchId') || 'demo';
    const sinceParam = url.searchParams.get('since');
    const sinceSeq = sinceParam !== null && !Number.isNaN(Number(sinceParam)) ? Number(sinceParam) : 0;

    registerWsClient(1);

    let replaying = true;
    let lastSentSeq = sinceSeq;
    const buffer: MatchEventPayload[] = [];
    let closed = false;

    const safeSend = (payload: unknown): void => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
      }
    };

    const emitEvent = (event: MatchEventPayload): void => {
      if (event.type === 'ball') {
        if (event.seq <= lastSentSeq) return;
        lastSentSeq = event.seq;
        const ballObj = event.ball as Record<string, unknown>;
        safeSend({
          ...ballObj,
          type: 'ball',
          seq: event.seq,
          matchId: event.matchId,
          ball: event.ball,
          scorecard: event.scorecard,
        });
        return;
      }
      if (event.type === 'match_reset') {
        lastSentSeq = 0;
      }
      safeSend(event);
    };

    let unsubscribe: (() => void) | null = null;

    void (async () => {
      try {
        // Subscribe BEFORE reading DB so no live ball is lost during replay
        unsubscribe = await matchBus.subscribe(matchId, (event) => {
          if (closed) return;
          if (replaying) {
            buffer.push(event);
          } else {
            emitEvent(event);
          }
        });

        const missedBalls = await getBallsSince(matchId, sinceSeq);
        for (const ball of missedBalls) {
          if (closed) break;
          if (ball.seq > lastSentSeq) {
            lastSentSeq = ball.seq;
            safeSend({
              ...ball,
              type: 'ball',
              seq: ball.seq,
              matchId,
              ball,
            });
          }
        }

        replaying = false;
        for (const buffered of buffer) {
          if (closed) break;
          emitEvent(buffered);
        }
        buffer.length = 0;
      } catch (err) {
        console.error('WebSocket replay/subscribe error:', err);
        if (ws.readyState === WebSocket.OPEN) {
          ws.close(1011, 'Internal server error');
        }
      }
    })();

    ws.on('error', () => {
      if (!closed) {
        closed = true;
        registerWsClient(-1);
        if (unsubscribe) unsubscribe();
      }
    });

    ws.on('close', () => {
      if (!closed) {
        closed = true;
        registerWsClient(-1);
        if (unsubscribe) unsubscribe();
      }
    });
  });

  return wss;
}
