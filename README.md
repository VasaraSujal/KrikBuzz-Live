# Krikbuzz Live — Real-Time Cricket Match Centre with AI

- **Live Frontend (Vercel)**: https://krik-buzz-live-two.vercel.app/
- **Live Backend API & WebSocket (Render)**: https://krikbuzz-live-dwp1.onrender.com/ (`GET /api/health`)
- **GitHub Repository**: https://github.com/VasaraSujal/KrikBuzz-Live

**Krikbuzz Live** is a full-stack, mobile-first real-time cricket match centre engineered for **sub-second score delivery (`< 1s`)**, **zero-gap WebSocket reconnect replay**, **over-by-over fan predictions with live leaderboards**, **AI-moderated fan chat**, and **grounded Gemini AI commentary & Q&A**.

Built as a production-style monorepo (`server/` + `client/` + `docker-compose.yml`), it solves the hardest real-time sports engineering challenges: keeping 50+ concurrent clients synchronized under 1 second, recovering missed deliveries without gaps or duplicates on flaky mobile networks, and preventing LLM hallucinations by grounding every AI answer in deterministic PostgreSQL match statistics.

---

## Table of Contents

1. [Requirement Coverage Matrix](#requirement-coverage-matrix)
2. [System Architecture & Data Flows](#system-architecture--data-flows)
3. [Core Engineering Decisions](#core-engineering-decisions)
4. [Frontend Pages & User Experience](#frontend-pages--user-experience)
5. [Project Folder Structure](#project-folder-structure)
6. [API & WebSocket Contract (with Payloads)](#api--websocket-contract-with-payloads)
7. [Environment Variables Reference](#environment-variables-reference)
8. [Quick Start & Multi-Instance Scaling](#quick-start--multi-instance-scaling)
9. [Testing & Verification](#testing--verification)

---

## Requirement Coverage Matrix

| Category | Requirement | Implementation & Verification |
| :--- | :--- | :--- |
| **M1: Auth & Roles** | Secure signup/login, `fan` & `admin` RBAC | `POST /api/auth/signup` & `POST /api/auth/login` using `bcryptjs` + JWT Bearer tokens. Public signup always assigns `fan`; `POST /api/matches/:id/simulate` enforces `admin` (`403` for fans). |
| **M2: Live Feed & Scorecard** | Sequenced balls, legal-ball overs, run rate | Every ball receives a monotonic `seq` per match (`UNIQUE (match_id, seq)`). Wides and no-balls add runs/extras without incrementing legal ball count (`overs` formatted as `X.Y`). |
| **M3: Realtime & Replay** | `< 1s` WS fan-out & `since=<seq>` replay | `/ws?matchId=<id>&since=<seq>` subscribes to live events *before* querying Postgres, replays missed balls in order, and deduplicates buffered live events by `seq`. Verified at **50 concurrent WS clients `< 1s`**. |
| **M4: Predictions** | Over bucket picks, locking & leaderboard | Fans predict `0-5`, `6-10`, or `11+` runs for upcoming overs. Locked once the over starts (`409`), 1 prediction per fan per over, auto-scored after the 6th legal ball (`10` exact, `3` adjacent, `0` far). |
| **M5: Fan Chat** | Realtime chat, rate limit & AI moderation | Sliding-window rate limit (**5 messages / 10s** → HTTP `429`) via atomic Redis `MULTI` + in-memory fallback. Gemini + regex moderation blocks abuse with **HTTP `422`**. |
| **M6: Grounded AI** | Non-blocking commentary & "Ask the Match" | **(a)** 1-line ball commentary runs asynchronously after ball broadcast (never blocks live feed). **(b)** `POST /api/matches/:id/ask` injects exact Postgres stats into Gemini with strict refusal guardrails. |
| **M7: Product Quality** | Mobile-first UI, states & accessibility | Responsive multi-page React 19 app with Light/Dark themes, loading/empty/error states, ARIA `aria-live` regions, and keyboard navigation. |
| **G1: Horizontal Scale** | 2-instance WS hub via Redis Pub/Sub | Multiple API nodes share `match:<id>:events` channels over Redis Pub/Sub so clients connected to different instances receive identical live balls. |
| **G2: AI Summary** | 3-highlight innings summary | Automatically generates and broadcasts a 3-bullet AI summary when Innings 1 or Innings 2 concludes. |
| **Bonus Features** | Wicket Push, Offline PWA & Voice Q&A | Service Worker (`sw.js`) caches latest scorecard offline, VAPID Web Push sends alerts on wickets, and Web Speech API enables voice questions in "Ask the Match". |

---

## System Architecture & Data Flows

### High-Level Architecture

```mermaid
flowchart LR
  subgraph Client["Web Client (React 19 + Vite + PWA)"]
    UI["Multi-Page UI (/ , /live , /scorecard , /predictions , /chat , /ask)"]
    WSClient["useMatchSocket (/ws?matchId=demo&since=seq)"]
    SW["Service Worker (Offline Cache + Web Push)"]
  end

  subgraph API["Node.js + Express + ws Cluster"]
    REST["REST API (/api/*)"]
    Hub["WebSocket Hub (/ws)"]
    Sim["Always-Live Demo Simulator (2.5s)"]
    Engine["Scorecard & Prediction Engine"]
  end

  subgraph Data["State & Messaging"]
    PG["PostgreSQL 16 (users, matches, balls, predictions, chat, push)"]
    Redis["Redis 7 (Pub/Sub match:id:events + Rate Limit)"]
  end

  subgraph AI["External AI & Push"]
    Gemini["Google Gemini 2.5 Flash (Commentary, Moderation, Q&A, Summary)"]
    Push["Web Push (VAPID Wicket Alerts)"]
  end

  UI -->|HTTP Bearer JSON| REST
  WSClient <-->|Bi-directional JSON| Hub
  REST --> Engine
  Sim --> Engine
  Engine -->|Transactional Write| PG
  Engine -->|Publish Ball / Chat / Leaderboard| Redis
  Redis -->|Fan-out to All Instances| Hub
  Engine -.->|Async Non-Blocking| Gemini
  Engine -.->|On Wicket| Push
  Push -.-> SW
```

### Zero-Gap WebSocket Reconnect Replay (`since=<seq>`)

```mermaid
sequenceDiagram
  autonumber
  participant Fan as Reconnecting Fan (/ws?matchId=demo&since=42)
  participant Hub as WebSocket Hub (hub.ts)
  participant Bus as Redis Pub/Sub
  participant DB as PostgreSQL (balls)

  Fan->>Hub: Connect with since=42
  Hub->>Bus: Subscribe to match:demo:events FIRST
  Hub->>DB: SELECT * FROM balls WHERE match_id='demo' AND seq > 42 ORDER BY seq ASC
  Bus-->>Hub: Live ball seq=45 arrives during DB query
  Note over Hub: Buffer seq=45 while replaying=true
  DB-->>Hub: Returns missed balls [43, 44]
  Hub->>Fan: Emit ball seq=43, then seq=44 (lastSentSeq=44)
  Hub->>Fan: Flush buffered seq=45 (45 > 44)
  Bus-->>Hub: Live ball seq=46 arrives
  Hub->>Fan: Emit ball seq=46 immediately
```

For full sequence, state-machine, ER, and 100k-fan scaling diagrams, see **[ARCHITECTURE.md](file:///e:/Krikbuzz/ARCHITECTURE.md)**.

---

## Core Engineering Decisions

1. **Non-Blocking Live Ball Pipeline (`server/src/services/matchEngine.ts`)**:
   A PostgreSQL transaction (`FOR UPDATE` row lock on `matches`) assigns the next `seq`, computes the updated scorecard, and commits. Immediately after commit, `{ type: "ball", seq, ball, scorecard }` is published to Redis Pub/Sub. AI commentary generation, prediction scoring, innings summaries, and Web Push notifications all execute asynchronously so LLM latency never delays live score delivery.
2. **Anti-Hallucination Grounding (`server/src/services/gemini.ts`)**:
   `POST /api/matches/:id/ask` never lets the LLM invent stats or query freely. `computeMatchScorecard()` computes exact batting, bowling, over-by-over, and target numbers from PostgreSQL first, injects only that JSON snapshot + the last 12 balls into Gemini, and instructs the model to refuse any question not answerable from those facts.
3. **Atomic Sliding-Window Rate Limiting (`server/src/services/rateLimit.ts`)**:
   Uses a Redis `MULTI` sorted-set transaction (`ZREMRANGEBYSCORE` + `ZADD` + `ZCARD` + `PEXPIRE`) to enforce 5 messages per 10 seconds accurately even under concurrent bursts, with an in-memory fallback when Redis is unavailable.
4. **Always-Live Demo Simulator (`server/src/services/simulator.ts`)**:
   Match `id = "demo"` emits a realistic delivery every 2.5 seconds (`DEMO_BALL_INTERVAL_MS`) and automatically resets and loops when the match completes so the live feed never goes stale.

---

## Frontend Pages & User Experience

Built with **React 19**, **Tailwind CSS v4**, **Framer Motion**, and a pitch-emerald editorial design system (**Space Grotesk**, **Instrument Sans**, **Space Mono**) with a persisted **Light / Dark theme toggle** and full mobile responsiveness (`320px`–`1440px+`):

| Route | Page | Purpose |
| :--- | :--- | :--- |
| `/` | **Home & Match Hub** | Editorial overview, live telemetry marquee, interactive match snapshot, live metrics, server matches list, and dynamic active players. |
| `/live` | **Live Match Centre** | Broadcast scoreboard (CRR, RRR, target, current-over timeline, active batters/bowler), celebration banners (`4`, `6`, `W`), and filterable commentary (`All`, `4s & 6s`, `Wickets`, `Extras`). |
| `/scorecard` | **Full Scorecard** | 1st & 2nd innings switcher, animated over-by-over runs bar chart, complete batting & bowling tables, match leaders, and AI innings highlights. |
| `/predictions` | **Over Predictions** | Interactive `0-5`, `6-10`, `11+` bucket selector with automatic over-lock status, scoring rules, completed over totals, and live leaderboard. |
| `/chat` | **Pavilion Fan Chat** | Real-time match chat with quick-cheer chips, rate-limit feedback (`429`), and AI moderation alerts (`422`). |
| `/ask` | **Ask the Match AI** | Multi-turn grounded Q&A with suggested stat chips, Web Speech API voice input, and live grounded facts sidebar. |
| `/login` | **Sign In / Sign Up** | Dedicated authentication page with seeded fan & admin demo credentials. |

---

## Project Folder Structure

```text
e:\Krikbuzz\
├── docker-compose.yml              # PostgreSQL 16 (port 5433) + Redis 7 (port 6379)
├── package.json                    # Root workspace scripts (dev, build, test, docker)
├── .env.example                    # Environment variable template
├── README.md                       # Complete project documentation & API reference
├── ARCHITECTURE.md                 # Deep-dive diagrams, flows, ER schema & scaling notes
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   └── src/
│       ├── index.ts                # HTTP + WS server bootstrap & demo simulator start
│       ├── app.ts                  # Express app & /api/health
│       ├── config.ts               # Env & runtime configuration
│       ├── types.ts                # Shared backend domain types
│       ├── db/
│       │   ├── pool.ts             # PostgreSQL connection pool
│       │   ├── schema.sql          # Relational schema & unique/index constraints
│       │   └── migrate.ts          # Auto-migration & seeded demo match/accounts
│       ├── middleware/
│       │   └── auth.ts             # JWT verification & fan/admin RBAC guards
│       ├── routes/
│       │   ├── auth.ts             # /api/auth/signup, /api/auth/login
│       │   └── matches.ts          # /api/matches/*, predictions, chat, ask, simulate, push
│       ├── services/
│       │   ├── scorecard.ts        # Deterministic runs, wickets, legal-ball overs & rates
│       │   ├── matchEngine.ts      # Atomic ball persistence, WS broadcast & async hooks
│       │   ├── simulator.ts        # Always-live 'demo' ball generator (loops forever)
│       │   ├── predictions.ts      # Bucket mapping, 10/3/0 scoring & leaderboard
│       │   ├── rateLimit.ts        # Atomic Redis 5-in-10s sliding window + fallback
│       │   ├── redisBus.ts         # Redis Pub/Sub event bus across API instances
│       │   ├── gemini.ts           # Non-blocking commentary, moderation, grounded Q&A, summary
│       │   └── push.ts             # VAPID Web Push notifications on wickets
│       ├── ws/
│       │   └── hub.ts              # /ws?matchId=<id>&since=<seq> ordered replay + live fan-out
│       └── __tests__/
│           ├── unit.test.ts        # Scorecard, prediction scoring, rate limit, AI grounding
│           └── contract.test.ts    # Full API contract, 50-client <1s WS & replay tests
└── client/
    ├── package.json
    ├── vite.config.ts              # Vite + Tailwind v4 + /api & /ws proxy
    ├── index.html
    ├── public/
    │   ├── manifest.webmanifest    # PWA manifest
    │   ├── sw.js                   # Service Worker (offline scorecard cache + push handler)
    │   └── images/stadium-bg.jpg   # Stadium atmosphere backdrop
    └── src/
        ├── main.tsx                # App entry + Service Worker registration
        ├── App.tsx                 # BrowserRouter routes & Theme/Match/Motion providers
        ├── index.css               # Design tokens (Light/Dark), typography & keyframes
        ├── api.ts                  # Typed REST client & offline localStorage snapshot
        ├── types.ts                # Frontend TypeScript interfaces
        ├── context/
        │   ├── MatchContext.tsx    # Shared live match state, match switcher & WS lifecycle
        │   └── ThemeContext.tsx    # Persisted Light/Dark theme state
        ├── hooks/
        │   └── useMatchSocket.ts   # Auto-reconnecting WS client tracking lastSeq
        ├── components/
        │   ├── Layout.tsx          # Masthead, pill nav, theme toggle, mobile nav & footer
        │   ├── ScoreboardCard.tsx  # Live score, CRR/RRR, current over timeline, batters/bowler
        │   ├── BallFeed.tsx        # Animated ball-by-ball cards, over dividers & AI highlights
        │   ├── FullScorecard.tsx   # Innings switcher, over bar chart, batting/bowling tables
        │   ├── PredictionsPanel.tsx# Bucket selector & animated live leaderboard
        │   ├── ChatPanel.tsx       # Moderated live chat with quick-cheer chips
        │   ├── AskMatchPanel.tsx   # Grounded Q&A history + Web Speech voice input
        │   ├── CricketAnimations.tsx # Celebration banner, spinning ball & live equalizer
        │   ├── AnimatedNumber.tsx  # Smooth rAF rolling numeric counters
        │   └── MotionPrimitives.tsx# Page transitions & staggered grid wrappers
        └── pages/
            ├── HomePage.tsx        # Editorial intro, live ticker, snapshot, squads & directory
            ├── LiveMatchPage.tsx   # Live scoreboard, filterable ball feed & navigation
            ├── ScorecardPage.tsx   # Full scorecard, leaders & AI innings highlights
            ├── PredictionsPage.tsx # Over predictions, scoring rules & over totals
            ├── ChatPage.tsx        # Fan chat room, match pulse & moderation guidelines
            ├── AskPage.tsx         # Ask Match AI + live grounded facts panel
            └── AuthPage.tsx        # Sign in / Sign up page
```

---

## API & WebSocket Contract (with Payloads)

| Endpoint / Channel | Auth | Request / Query | Response / Event |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | — | `200` `{ "status": "ok" }` |
| `POST /api/auth/signup` | Public | `{ "email", "password", "name" }` | `201` `{ "token": "...", "user": { "id", "email", "name", "role": "fan" } }` |
| `POST /api/auth/login` | Public | `{ "email", "password" }` | `200` `{ "token": "...", "user": { ... } }` |
| `GET /api/matches` | Public | — | `200` `{ "matches": [ { "id", "title", "scorecard", ... } ] }` |
| `GET /api/matches/:id/balls` | Public | `?since=<seq>` | `200` `{ "balls": [ ... ] }` (ordered `seq > since`) |
| `WS /ws` | Public | `?matchId=<id>&since=<seq>` | JSON frames: `{ "type": "ball", "seq": 1, "ball": {...}, "scorecard": {...} }` |
| `POST /api/matches/:id/predictions` | Bearer | `{ "innings": 1, "over": 2, "bucket": "6-10" }` | `201` `{ "prediction": {...} }` (`409` if locked or duplicate) |
| `GET /api/matches/:id/leaderboard` | Public | — | `200` `{ "leaderboard": [ { "userId", "name", "totalPoints", "exactHits" } ] }` |
| `POST /api/matches/:id/chat` | Bearer | `{ "text": "Great six!" }` | `201` `{ "message": {...} }` (`422` abuse, `429` rate limit) |
| `POST /api/matches/:id/ask` | Public | `{ "question": "Who is the top scorer?" }` | `200` `{ "answer": "..." }` |
| `POST /api/matches/:id/simulate` | **Admin** | `{}` or custom ball fields | `201` `{ "ball": {...}, "scorecard": {...} }` (`403` for fans) |
| `POST /api/matches/:id/push-subscribe` | Optional | PushSubscription JSON | `201` `{ "subscribed": true }` |

---

## Environment Variables Reference

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `4000` | HTTP & WebSocket server port |
| `DATABASE_URL` | `postgresql://krikbuzz:krikbuzz_dev_password@localhost:5433/krikbuzz` | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379` | Redis URL for Pub/Sub & sliding-window rate limiting |
| `JWT_SECRET` | `krikbuzz-super-secret-jwt-key-change-in-prod` | Secret key for signing Bearer JWT tokens |
| `GEMINI_API_KEY` | *(empty)* | Google Gemini API key (uses deterministic fallback if unset) |
| `DEMO_BALL_INTERVAL_MS` | `2500` | Interval (ms) between automatic `demo` match deliveries |
| `ENABLE_DEMO_SIMULATOR` | `true` | Set `false` on secondary instances in multi-node setups |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | *(auto-generated if empty)* | VAPID keys for Web Push wicket notifications |

---

## Quick Start & Multi-Instance Scaling

### 1. Start PostgreSQL & Redis
```powershell
docker compose up -d
```

### 2. Configure Environment & Install Dependencies
```powershell
Copy-Item .env.example .env
# Optional: set GEMINI_API_KEY in .env
npm --prefix server install
npm --prefix client install
```

### 3. Run Backend & Frontend
```powershell
# Terminal 1 — Backend API, WebSocket Hub & Always-Live Demo Simulator (:4000)
npm run dev:server

# Terminal 2 — Mobile-First React PWA Client (:5173)
npm run dev:client
```
Open `http://localhost:5173`:
- **Seeded Fan**: `fan@krikbuzz.live` / `fan123`
- **Seeded Admin**: `admin@krikbuzz.live` / `admin123`

### 4. Multi-Instance Redis Pub/Sub Scaling (G1)
```powershell
# Instance 1 (runs demo simulator)
$env:PORT="4000"; $env:INSTANCE_ID="api-1"; npm --prefix server run dev

# Instance 2 (simulator disabled; synced via Redis match:<id>:events)
$env:PORT="4001"; $env:INSTANCE_ID="api-2"; $env:ENABLE_DEMO_SIMULATOR="false"; npm --prefix server run dev
```

---

## Testing & Verification

```powershell
# Run unit tests + live Postgres/Redis/50-client WS contract suite
npm --prefix server test

# Production type-check & bundle builds
npm --prefix server run build
npm --prefix client run build
```

- **Unit Suite (`server/src/__tests__/unit.test.ts` — 7 tests)**: Verifies legal-ball overs math, prediction bucket mapping & adjacent scoring (`10`/`3`/`0`), 5-in-10s rate limiter, chat moderation, and AI grounding/refusal.
- **Contract & Realtime Suite (`server/src/__tests__/contract.test.ts` — 2 tests)**: Verifies `/api/health`, signup/login & admin RBAC, prediction locking & duplicate rejection, AI chat moderation (`422`) & rate limiting (`429`), grounded `/ask`, **50 concurrent WebSocket clients receiving a simulated ball in `< 1s`**, and `since=<seq>` ordered reconnect replay.

---

## AI Usage Log

### In-App Runtime AI (Google Gemini 2.5 Flash)
- **Non-Blocking Ball Commentary (`server/src/services/gemini.ts`)**: Generates 1-line delivery commentary from single-ball JSON after the live `ball` event is already broadcast.
- **Chat Moderation (`POST /api/matches/:id/chat`)**: Evaluates fan messages for abuse/toxicity alongside a fast regex guard, returning HTTP `422` for blocked content.
- **Grounded Match Q&A (`POST /api/matches/:id/ask`)**: Injects deterministic PostgreSQL scorecard stats and recent balls with strict refusal instructions so no numbers are invented.
- **Innings Summary (`G2`)**: Generates 3-bullet innings highlights from stored innings stats when an innings ends.
- **Resilient Fallbacks**: Every AI function includes deterministic local fallbacks if `GEMINI_API_KEY` is unset or rate-limited.

### Development & Design Tooling
- **Google Stitch (`StitchMCP`)**: Used to design the light-first editorial `DESIGN.md` system and 4 core screen layouts before implementing them dynamically in React.
- **Antigravity AI Assistant**: Used for full-stack scaffolding, TypeScript/React implementation, Vitest contract/load testing, and documentation review.
