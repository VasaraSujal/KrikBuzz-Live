# Krikbuzz Live — Architecture & Technical Deep Dive

This document details the internal architecture, data flows, database schema, real-time synchronization guarantees, AI guardrails, and horizontal scaling characteristics of **Krikbuzz Live**.

---

## 1. End-to-End Ball Delivery & Fan-Out Flow

Every ball—whether emitted by the always-live `demo` simulator or triggered by an admin via `POST /api/matches/:id/simulate`—follows a non-blocking pipeline so live score updates reach all connected clients in **under 1 second**.

```mermaid
flowchart TD
  Trigger["Demo Simulator (2.5s) or Admin POST /simulate"] --> Tx["PostgreSQL Transaction (FOR UPDATE lock on match)"]
  Tx --> Seq["Assign next monotonic seq = lastSeq + 1"]
  Seq --> Calc["Compute legal-ball overs, runs, wickets & run rate"]
  Calc --> Commit["Commit ball & match state to PostgreSQL"]
  Commit --> Pub["Publish { type: 'ball', seq, ball, scorecard } to Redis Pub/Sub"]
  Pub --> Hub["All API Instances /ws Hubs fan out immediately (< 1s)"]

  Commit -.->|Async Fire-and-Forget| AI["Gemini 2.5 Flash: 1-line commentary"]
  AI -.-> UpdateDB["UPDATE balls SET commentary = ..."]
  UpdateDB -.-> PubComm["Publish { type: 'commentary', seq }"]

  Commit -.->|If 6th legal ball| ScorePred["Score Over Predictions (10 / 3 / 0 pts) + Publish leaderboard"]
  Commit -.->|If innings ended| Summary["Gemini: 3-highlight Innings Summary + Publish"]
  Commit -.->|If is_wicket| Push["Send VAPID Web Push to subscribed fans"]
```

---

## 2. Reconnect Replay Without Gaps or Duplicates (`M3`)

A classic distributed-systems race condition occurs when a client reconnects with `since=<seq>`: if the server queries the database *before* subscribing to live events, a ball committed during that window is missed; if it subscribes *after*, duplicates or out-of-order frames can occur.

`server/src/ws/hub.ts` eliminates this race condition using **Subscribe-Before-Query + Per-Socket Buffering + Monotonic `seq` Deduplication**:

```mermaid
sequenceDiagram
  autonumber
  participant Client as Reconnecting Fan (/ws?matchId=demo&since=42)
  participant Hub as WebSocket Hub (hub.ts)
  participant Bus as Redis Pub/Sub (match:demo:events)
  participant DB as PostgreSQL (balls)

  Client->>Hub: Connect with since=42
  Note over Hub: Set replaying = true, lastSentSeq = 42
  Hub->>Bus: Subscribe to match:demo:events FIRST
  Hub->>DB: SELECT * FROM balls WHERE match_id='demo' AND seq > 42 ORDER BY seq ASC
  Bus-->>Hub: Live ball seq=45 arrives mid-query
  Note over Hub: replaying == true -> Push seq=45 into socket buffer
  DB-->>Hub: Returns missed balls [seq=43, seq=44]
  Hub->>Client: Send ball seq=43, then seq=44 (lastSentSeq = 44)
  Note over Hub: Set replaying = false & flush buffer
  Hub->>Client: Send buffered seq=45 (since 45 > lastSentSeq=44)
  Bus-->>Hub: Live ball seq=46 arrives
  Hub->>Client: Send ball seq=46 immediately
```

---

## 3. Over Prediction Lifecycle & Scoring (`M4`)

Predictions are locked per `(match_id, user_id, innings, over_num)` via a database `UNIQUE` constraint and server-side over-start validation in `server/src/routes/matches.ts`.

```mermaid
stateDiagram-v2
  [*] --> Open: Next over not started yet
  Open --> Submitted: Fan picks 0-5, 6-10, or 11+
  Open --> Locked: 1st ball of target over recorded (HTTP 409)
  Submitted --> Locked: 1st ball of target over recorded
  Locked --> Scored: 6th legal ball of over completes
  Scored --> ExactMatch: Bucket matches over runs (+10 pts)
  Scored --> AdjacentMatch: Off by 1 bucket (+3 pts)
  Scored --> NoPoints: 0-5 vs 11+ (+0 pts)
```

---

## 4. AI Guardrails & Anti-Hallucination Design (`M6`)

To guarantee Gemini never invents player runs, wickets, or match outcomes:
1. **Deterministic Pre-Computation (`server/src/services/scorecard.ts`)**: All batting, bowling, over-by-over, and target figures are computed deterministically from PostgreSQL `balls` rows.
2. **Strict Context Injection (`server/src/services/gemini.ts`)**: `POST /api/matches/:id/ask` passes **only** that computed JSON snapshot and the last 12 deliveries to Gemini 2.5 Flash.
3. **Explicit Refusal Instruction**: The system prompt instructs the model to answer **only** from the provided JSON and explicitly refuse questions outside stored match data (e.g., weather, future predictions, external trivia).
4. **Non-Blocking Commentary**: Ball commentary is generated asynchronously *after* the `ball` WebSocket event is published, using only that single delivery's JSON.
5. **Deterministic Fallback**: If `GEMINI_API_KEY` is absent or rate-limited, deterministic templates and stat resolvers keep every AI endpoint functional.

---

## 5. Fan Chat Rate Limiting & Moderation (`M5`)

```mermaid
flowchart LR
  Req["POST /api/matches/:id/chat { text }"] --> Auth["Verify JWT Bearer"]
  Auth --> Mod["AI Moderation (Regex + Gemini 2.5 Flash)"]
  Mod -->|Abusive| R422["HTTP 422 Unprocessable Entity"]
  Mod -->|Clean| RL["Atomic Redis MULTI Sliding Window (5 msgs / 10s)"]
  RL -->|Count > 5| R429["HTTP 429 Too Many Requests"]
  RL -->|Allowed| Save["INSERT INTO chat_messages"]
  Save --> Pub["Publish to Redis match:id:events -> WS Broadcast"]
```

---

## 6. Database Schema (`server/src/db/schema.sql`)

```mermaid
erDiagram
  users ||--o{ predictions : places
  users ||--o{ chat_messages : writes
  users ||--o{ push_subscriptions : registers
  matches ||--o{ balls : contains
  matches ||--o{ predictions : has
  matches ||--o{ chat_messages : hosts

  users {
    uuid id PK
    text email UK
    text password_hash
    text name
    text role "fan | admin"
  }
  matches {
    text id PK
    text title
    text team_a
    text team_b
    text status "upcoming | live | completed"
    int current_innings
    int overs_limit
    int target_runs
    jsonb innings1_summary
    jsonb innings2_summary
  }
  balls {
    serial id PK
    text match_id FK
    int seq "UNIQUE(match_id, seq)"
    int innings
    int over_num
    int ball_in_over
    boolean is_legal
    int runs
    int extras
    text extra_type
    boolean is_wicket
    text batsman
    text bowler
    text commentary
  }
  predictions {
    serial id PK
    text match_id FK
    uuid user_id FK
    int innings
    int over_num "UNIQUE(match_id, user_id, innings, over_num)"
    text bucket "0-5 | 6-10 | 11+"
    int points_awarded
    boolean scored
  }
```

---

## 7. Architectural Trade-offs

| Decision | Choice Made | Alternative Considered | Trade-off & Rationale |
| :--- | :--- | :--- | :--- |
| **WebSocket Transport** | Native `ws` (`/ws?matchId=<id>&since=<seq>`) | Socket.IO | `ws` has lower per-connection memory/framing overhead and matches the exact `/ws` URL contract cleanly, at the cost of implementing reconnect backoff and `since` replay explicitly in `useMatchSocket.ts` and `hub.ts`. |
| **Ball Sequencing & Scorecard** | PostgreSQL `FOR UPDATE` transaction + deterministic replay from `balls` | Redis-only counter + cached JSON | Computing scorecards deterministically from persisted `balls` guarantees zero drift between live feed and Q&A stats, trading slight read computation for strict consistency. |
| **AI Commentary Latency** | Async fire-and-forget `commentary` event after `ball` broadcast | Waiting for Gemini before broadcasting `ball` | Keeps live score updates `< 1s` regardless of LLM latency; UI briefly shows `"Generating AI commentary..."` until the async update arrives. |
| **Chat Rate Limit** | Atomic Redis `MULTI` sorted-set window + in-memory fallback | Fixed-window `INCR` or DB count | Sliding window prevents boundary-burst exploits (`5` msgs / `10s`) and falls back gracefully if Redis is unavailable. |
| **Cloud Free-Tier Hosting** | Vercel (SPA) + Render (API/WS) + Neon (PG) + Upstash (Redis) | Single-host VPS | Zero cost with global CDN for the frontend and persistent WebSockets on Render; free-tier Render sleeps after 15m idle (~30s cold start). |

---

## 8. Walkthrough: What Breaks First at 100,000 Concurrent Fans?

1. **Single-Node WebSocket Memory & Fan-Out Bottleneck**:
   - **What breaks**: Holding 100k open TCP/WebSocket connections on one Node.js process exhausts OS file descriptors (`ulimit -n`), heap memory, and single-threaded event-loop CPU when serializing JSON 100k times per ball.
   - **Mitigation**: Run stateless WebSocket gateway pods behind a Layer-7 load balancer, connected via Redis Pub/Sub (already implemented in `redisBus.ts` for G1) and pre-serializing the broadcast JSON string once per match event instead of per socket.
2. **PostgreSQL Connection Pool & Read Contention**:
   - **What breaks**: If 100k fans hit `GET /api/matches/:id` or `GET /api/matches/:id/leaderboard` simultaneously on reconnect or after an over, `pg.Pool (max: 20)` saturates immediately.
   - **Mitigation**: Cache computed `MatchScorecard` and `LeaderboardEntry[]` snapshots in Redis (invalidated on ball/over write) and push deltas directly over WebSockets so clients rarely need REST polling.
3. **LLM API Rate Limits**:
   - **What breaks**: 100k fans using `/ask` or `/chat` concurrently would hit Gemini QPS limits.
   - **Mitigation**: Cache identical `/ask` questions per `(matchId, lastSeq, normalizedQuestion)` in Redis, and keep the local regex moderation + deterministic Q&A fallback ready as a circuit breaker.
