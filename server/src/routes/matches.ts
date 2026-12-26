import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import {
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import {
  getBallsSince,
  getMatch,
  getMatchScorecard,
  recordBall,
} from '../services/matchEngine.js';
import { simulateNextBall, touchMatchActivity } from '../services/simulator.js';
import { getLeaderboard } from '../services/predictions.js';
import { checkChatRateLimit } from '../services/rateLimit.js';
import { answerMatchQuestion, moderateChatMessage } from '../services/gemini.js';
import { matchBus } from '../services/redisBus.js';
import { getVapidPublicKey } from '../services/push.js';
import type { MatchRecord } from '../types.js';

export const matchesRouter = Router();

matchesRouter.use((_req, _res, next) => {
  touchMatchActivity();
  next();
});

const paramId = (v: string | string[]): string => (Array.isArray(v) ? v[0] : v);

matchesRouter.get('/', async (_req, res) => {
  try {
    const result = await pool.query<MatchRecord>('SELECT * FROM matches ORDER BY created_at ASC');
    const enriched = await Promise.all(
      result.rows.map(async (m) => ({
        ...m,
        scorecard: await getMatchScorecard(m.id),
      }))
    );
    res.json({ matches: enriched });
  } catch (err) {
    console.error('List matches error:', err);
    res.status(500).json({ error: 'Failed to load matches' });
  }
});

matchesRouter.get('/:id', async (req, res) => {
  const matchId = paramId(req.params.id);
  try {
    const match = await getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const scorecard = await getMatchScorecard(match.id);
    res.json({ match, scorecard });
  } catch (err) {
    console.error('Get match error:', err);
    res.status(500).json({ error: 'Failed to load match' });
  }
});

matchesRouter.get('/:id/balls', async (req, res) => {
  const matchId = paramId(req.params.id);
  const sinceRaw = req.query.since;
  const since = sinceRaw !== undefined && !Number.isNaN(Number(sinceRaw)) ? Number(sinceRaw) : 0;

  try {
    const match = await getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const balls = await getBallsSince(matchId, since);
    res.json({ balls });
  } catch (err) {
    console.error('Get balls error:', err);
    res.status(500).json({ error: 'Failed to load balls' });
  }
});

const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

matchesRouter.post('/:id/predictions', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = predictionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid prediction payload', details: parsed.error.flatten() });
    return;
  }

  const matchId = paramId(req.params.id);
  const userId = req.user!.id;
  const { innings, over, bucket } = parsed.data;

  try {
    const scorecard = await getMatchScorecard(matchId);
    if (!scorecard) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    if (scorecard.status === 'completed') {
      res.status(409).json({ error: 'Match is already completed' });
      return;
    }
    if (over > scorecard.oversLimit) {
      res.status(400).json({ error: `Over cannot exceed match limit (${scorecard.oversLimit})` });
      return;
    }

    // Lock check: once an innings/over has started, predictions for it are locked
    if (innings < scorecard.currentInnings) {
      res.status(409).json({ error: 'Innings has already finished; predictions locked' });
      return;
    }
    if (innings === scorecard.currentInnings) {
      const innScore = innings === 1 ? scorecard.innings1 : scorecard.innings2;
      const startedOver = Math.floor(innScore.legalBalls / 6) + 1;
      const hasAnyBallInOver = innScore.overRuns[over] !== undefined;
      if (over < startedOver || (over === startedOver && (innScore.legalBalls % 6 > 0 || hasAnyBallInOver))) {
        res.status(409).json({ error: `Over ${over} has already started; predictions are locked` });
        return;
      }
    }

    const existing = await pool.query(
      `SELECT id FROM predictions
       WHERE match_id = $1 AND user_id = $2 AND innings = $3 AND over_num = $4`,
      [matchId, userId, innings, over]
    );
    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({ error: 'You already submitted a prediction for this over' });
      return;
    }

    const inserted = await pool.query(
      `INSERT INTO predictions (match_id, user_id, innings, over_num, bucket)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, match_id, user_id, innings, over_num AS over, bucket, points_awarded, scored, created_at`,
      [matchId, userId, innings, over, bucket]
    );

    res.status(201).json({ prediction: inserted.rows[0] });
  } catch (err) {
    console.error('Prediction error:', err);
    res.status(500).json({ error: 'Failed to submit prediction' });
  }
});

matchesRouter.get('/:id/leaderboard', async (req, res) => {
  const matchId = paramId(req.params.id);
  try {
    const match = await getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const leaderboard = await getLeaderboard(matchId);
    res.json({ leaderboard });
  } catch (err) {
    console.error('Leaderboard error:', err);
    res.status(500).json({ error: 'Failed to load leaderboard' });
  }
});

matchesRouter.get('/:id/chat', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, match_id, user_id, user_name, text, created_at
       FROM chat_messages
       WHERE match_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.params.id]
    );
    res.json({ messages: result.rows.reverse() });
  } catch (err) {
    console.error('Get chat error:', err);
    res.status(500).json({ error: 'Failed to load chat' });
  }
});

const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(400),
});

matchesRouter.post('/:id/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat message' });
    return;
  }

  const matchId = paramId(req.params.id);
  const user = req.user!;

  try {
    const match = await getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const moderation = await moderateChatMessage(parsed.data.text);
    if (!moderation.allowed) {
      res.status(422).json({
        error: moderation.reason ?? 'Message blocked by AI moderation.',
      });
      return;
    }

    const rate = await checkChatRateLimit(user.id);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Rate limit exceeded. Try again in ${rate.retryAfterSeconds}s.`,
      });
      return;
    }

    const inserted = await pool.query(
      `INSERT INTO chat_messages (match_id, user_id, user_name, text)
       VALUES ($1, $2, $3, $4)
       RETURNING id, match_id, user_id, user_name, text, created_at`,
      [matchId, user.id, user.name, parsed.data.text]
    );
    const message = inserted.rows[0];

    await matchBus.publish(matchId, { type: 'chat', matchId, message });
    res.status(201).json({ message });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Failed to post chat message' });
  }
});

const askSchema = z.object({
  question: z.string().trim().min(1, 'Question cannot be empty').max(500),
});

matchesRouter.post('/:id/ask', async (req, res) => {
  const matchId = paramId(req.params.id);
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Question is required' });
    return;
  }

  try {
    const scorecard = await getMatchScorecard(matchId);
    if (!scorecard) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const balls = await getBallsSince(matchId, 0);
    const answer = await answerMatchQuestion(parsed.data.question, scorecard, balls);
    res.json({ answer });
  } catch (err) {
    console.error('Ask match error:', err);
    res.status(500).json({ error: 'Failed to answer question' });
  }
});

const simulateBallSchema = z
  .object({
    runs: z.number().int().min(0).max(7).optional(),
    extras: z.number().int().min(0).max(5).optional(),
    extra_type: z.enum(['wide', 'noball', 'bye', 'legbye']).nullable().optional(),
    is_wicket: z.boolean().optional(),
    wicket_type: z.string().nullable().optional(),
    batsman: z.string().optional(),
    non_striker: z.string().optional(),
    bowler: z.string().optional(),
    is_legal: z.boolean().optional(),
  })
  .optional();

matchesRouter.post('/:id/simulate', requireAuth, requireAdmin, async (req, res) => {
  const matchId = paramId(req.params.id);
  const parsed = simulateBallSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid simulation payload' });
    return;
  }

  try {
    const match = await getMatch(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const hasCustomFields =
      parsed.data && Object.keys(parsed.data).length > 0;
    const result = hasCustomFields
      ? await recordBall(matchId, parsed.data!)
      : await simulateNextBall(matchId);

    res.status(201).json(result);
  } catch (err) {
    console.error('Simulate error:', err);
    res.status(500).json({ error: 'Failed to simulate delivery' });
  }
});

matchesRouter.get('/:id/push-key', (_req, res) => {
  res.json({ publicKey: getVapidPublicKey() });
});

const pushSubSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string(),
    auth: z.string(),
  }),
});

matchesRouter.post('/:id/push-subscribe', async (req: AuthenticatedRequest, res) => {
  const parsed = pushSubSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid push subscription' });
    return;
  }

  try {
    await pool.query(
      `INSERT INTO push_subscriptions (user_id, match_id, endpoint, keys_json)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (endpoint) DO UPDATE SET match_id = $2, keys_json = $4`,
      [req.user?.id ?? null, req.params.id, parsed.data.endpoint, JSON.stringify(parsed.data.keys)]
    );
    res.status(201).json({ subscribed: true });
  } catch (err) {
    console.error('Push subscribe error:', err);
    res.status(500).json({ error: 'Failed to save push subscription' });
  }
});
