import { pool } from '../db/pool.js';
import type { PredictionBucket } from '../types.js';
import { matchBus } from './redisBus.js';

const BUCKET_ORDER: PredictionBucket[] = ['0-5', '6-10', '11+'];

export function getBucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scoreBucket(predicted: PredictionBucket, actual: PredictionBucket): number {
  if (predicted === actual) return 10;
  const diff = Math.abs(BUCKET_ORDER.indexOf(predicted) - BUCKET_ORDER.indexOf(actual));
  return diff === 1 ? 3 : 0;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  totalPoints: number;
  predictionsCount: number;
  exactHits: number;
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const res = await pool.query<{
    user_id: string;
    name: string;
    total_points: string;
    predictions_count: string;
    exact_hits: string;
  }>(
    `SELECT
       p.user_id,
       u.name,
       COALESCE(SUM(p.points_awarded), 0) AS total_points,
       COUNT(p.id) AS predictions_count,
       COUNT(p.id) FILTER (WHERE p.points_awarded = 10) AS exact_hits
     FROM predictions p
     JOIN users u ON u.id = p.user_id
     WHERE p.match_id = $1
     GROUP BY p.user_id, u.name
     ORDER BY total_points DESC, exact_hits DESC, u.name ASC`,
    [matchId]
  );

  return res.rows.map((r) => ({
    userId: r.user_id,
    name: r.name,
    totalPoints: Number(r.total_points),
    predictionsCount: Number(r.predictions_count),
    exactHits: Number(r.exact_hits),
  }));
}

export async function scoreCompletedOver(
  matchId: string,
  innings: number,
  overNum: number,
  overRuns: number
): Promise<void> {
  const actualBucket = getBucketForRuns(overRuns);
  const unscored = await pool.query<{ id: number; bucket: PredictionBucket }>(
    `SELECT id, bucket FROM predictions
     WHERE match_id = $1 AND innings = $2 AND over_num = $3 AND scored = false`,
    [matchId, innings, overNum]
  );

  if (unscored.rowCount && unscored.rowCount > 0) {
    for (const row of unscored.rows) {
      const pts = scoreBucket(row.bucket, actualBucket);
      await pool.query(
        'UPDATE predictions SET points_awarded = $1, scored = true WHERE id = $2',
        [pts, row.id]
      );
    }
    const leaderboard = await getLeaderboard(matchId);
    await matchBus.publish(matchId, {
      type: 'leaderboard',
      matchId,
      leaderboard,
    });
  }
}
