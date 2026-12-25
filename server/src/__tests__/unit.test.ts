import { describe, expect, it, beforeEach } from 'vitest';
import { computeMatchScorecard, formatOvers } from '../services/scorecard.js';
import { getBucketForRuns, scoreBucket } from '../services/predictions.js';
import { checkChatRateLimit, resetInMemoryRateLimits } from '../services/rateLimit.js';
import { deterministicAnswer, moderateChatMessage } from '../services/gemini.js';
import type { BallRecord, MatchRecord } from '../types.js';

const mockMatch: MatchRecord = {
  id: 'demo',
  title: 'India vs Australia',
  team_a: 'India',
  team_b: 'Australia',
  status: 'live',
  current_innings: 1,
  overs_limit: 5,
  target_runs: null,
  innings1_summary: null,
  innings2_summary: null,
};

describe('Scorecard Engine (M2)', () => {
  it('formats legal balls into cricket overs', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(13)).toBe('2.1');
  });

  it('excludes wides and noballs from legal ball count while counting runs', () => {
    const balls: BallRecord[] = [
      {
        match_id: 'demo',
        seq: 1,
        innings: 1,
        over_num: 1,
        ball_in_over: 1,
        is_legal: true,
        runs: 4,
        extras: 0,
        extra_type: null,
        is_wicket: false,
        wicket_type: null,
        batsman: 'Rohit Sharma',
        non_striker: 'Virat Kohli',
        bowler: 'Pat Cummins',
        commentary: null,
      },
      {
        match_id: 'demo',
        seq: 2,
        innings: 1,
        over_num: 1,
        ball_in_over: 1,
        is_legal: false,
        runs: 0,
        extras: 1,
        extra_type: 'wide',
        is_wicket: false,
        wicket_type: null,
        batsman: 'Rohit Sharma',
        non_striker: 'Virat Kohli',
        bowler: 'Pat Cummins',
        commentary: null,
      },
      {
        match_id: 'demo',
        seq: 3,
        innings: 1,
        over_num: 1,
        ball_in_over: 2,
        is_legal: true,
        runs: 6,
        extras: 0,
        extra_type: null,
        is_wicket: true,
        wicket_type: 'caught',
        batsman: 'Rohit Sharma',
        non_striker: 'Virat Kohli',
        bowler: 'Pat Cummins',
        commentary: null,
      },
    ];

    const sc = computeMatchScorecard(mockMatch, balls);
    expect(sc.innings1.runs).toBe(11);
    expect(sc.innings1.wickets).toBe(1);
    expect(sc.innings1.legalBalls).toBe(2);
    expect(sc.innings1.overs).toBe('0.2');
    expect(sc.innings1.runRate).toBe(33);
  });
});

describe('Predictions Scoring (M4)', () => {
  it('maps over runs to exact buckets', () => {
    expect(getBucketForRuns(0)).toBe('0-5');
    expect(getBucketForRuns(5)).toBe('0-5');
    expect(getBucketForRuns(6)).toBe('6-10');
    expect(getBucketForRuns(10)).toBe('6-10');
    expect(getBucketForRuns(11)).toBe('11+');
  });

  it('awards 10 for exact, 3 for adjacent, 0 for far', () => {
    expect(scoreBucket('0-5', '0-5')).toBe(10);
    expect(scoreBucket('0-5', '6-10')).toBe(3);
    expect(scoreBucket('6-10', '11+')).toBe(3);
    expect(scoreBucket('0-5', '11+')).toBe(0);
    expect(scoreBucket('11+', '0-5')).toBe(0);
  });
});

describe('Chat Rate Limiter & Moderation (M5)', () => {
  beforeEach(() => {
    resetInMemoryRateLimits();
  });

  it('allows 5 messages in 10s and blocks the 6th', async () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) {
      const res = await checkChatRateLimit('user-1', now + i * 100);
      expect(res.allowed).toBe(true);
    }
    const blocked = await checkChatRateLimit('user-1', now + 600);
    expect(blocked.allowed).toBe(false);
  });

  it('blocks abusive messages in moderation', async () => {
    const res = await moderateChatMessage('you are an asshole');
    expect(res.allowed).toBe(false);
  });
});

describe('AI Grounding & Refusal (M6)', () => {
  it('answers from stored stats and refuses unanswerable questions', () => {
    const sc = computeMatchScorecard(mockMatch, [
      {
        match_id: 'demo',
        seq: 1,
        innings: 1,
        over_num: 1,
        ball_in_over: 1,
        is_legal: true,
        runs: 6,
        extras: 0,
        extra_type: null,
        is_wicket: false,
        wicket_type: null,
        batsman: 'Virat Kohli',
        non_striker: 'Rohit Sharma',
        bowler: 'Pat Cummins',
        commentary: null,
      },
    ]);

    const top = deterministicAnswer('Who is the top scorer?', sc);
    expect(top).toContain('Virat Kohli');
    expect(top).toContain('6');

    const refused = deterministicAnswer('What is the weather forecast tomorrow?', sc);
    expect(refused.toLowerCase()).toContain('not available');
  });
});
