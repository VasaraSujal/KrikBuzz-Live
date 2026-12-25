import { pool } from '../db/pool.js';
import type { BallRecord, ExtraType, MatchRecord, MatchScorecard } from '../types.js';
import { computeInningsScorecard, computeMatchScorecard } from './scorecard.js';
import { matchBus } from './redisBus.js';
import { generateBallCommentary, generateInningsSummary } from './gemini.js';
import { scoreCompletedOver } from './predictions.js';
import { sendWicketPushNotifications } from './push.js';

export interface NewBallInput {
  runs?: number;
  extras?: number;
  extra_type?: ExtraType;
  is_wicket?: boolean;
  wicket_type?: string | null;
  batsman?: string;
  non_striker?: string;
  bowler?: string;
  is_legal?: boolean;
}

export async function getMatch(matchId: string): Promise<MatchRecord | null> {
  const res = await pool.query<MatchRecord>('SELECT * FROM matches WHERE id = $1', [matchId]);
  return res.rows[0] ?? null;
}

export async function getBallsSince(matchId: string, sinceSeq = 0): Promise<BallRecord[]> {
  const res = await pool.query<BallRecord>(
    'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC',
    [matchId, sinceSeq]
  );
  return res.rows;
}

export async function getMatchScorecard(matchId: string): Promise<MatchScorecard | null> {
  const match = await getMatch(matchId);
  if (!match) return null;
  const balls = await getBallsSince(matchId, 0);
  return computeMatchScorecard(match, balls);
}

export async function resetMatch(matchId: string): Promise<MatchScorecard | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM balls WHERE match_id = $1', [matchId]);
    await client.query('DELETE FROM predictions WHERE match_id = $1', [matchId]);
    await client.query(
      `UPDATE matches
       SET status = 'live', current_innings = 1, target_runs = NULL,
           innings1_summary = NULL, innings2_summary = NULL
       WHERE id = $1`,
      [matchId]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const scorecard = await getMatchScorecard(matchId);
  if (scorecard) {
    await matchBus.publish(matchId, { type: 'match_reset', matchId, scorecard });
  }
  return scorecard;
}

export async function recordBall(
  matchId: string,
  input: NewBallInput
): Promise<{ ball: BallRecord; scorecard: MatchScorecard }> {
  const client = await pool.connect();
  let insertedBall!: BallRecord;
  let updatedMatch!: MatchRecord;
  let allBalls: BallRecord[] = [];
  let completedOverNum: number | null = null;
  let completedOverInnings: number | null = null;
  let completedOverRuns = 0;
  let endedInnings: number | null = null;

  try {
    await client.query('BEGIN');
    const matchRes = await client.query<MatchRecord>(
      'SELECT * FROM matches WHERE id = $1 FOR UPDATE',
      [matchId]
    );
    if (matchRes.rowCount === 0) {
      throw new Error(`Match ${matchId} not found`);
    }
    const match = matchRes.rows[0];
    if (match.status === 'completed') {
      throw new Error('Match already completed');
    }

    const ballsRes = await client.query<BallRecord>(
      'SELECT * FROM balls WHERE match_id = $1 ORDER BY seq ASC',
      [matchId]
    );
    allBalls = ballsRes.rows;

    const lastSeq = allBalls.length > 0 ? allBalls[allBalls.length - 1].seq : 0;
    const nextSeq = lastSeq + 1;
    const innings = match.current_innings;

    const inningsBalls = allBalls.filter((b) => b.innings === innings);
    const legalBallsSoFar = inningsBalls.filter((b) => b.is_legal).length;

    const extraType: ExtraType = input.extra_type ?? null;
    const isLegal =
      input.is_legal !== undefined
        ? input.is_legal
        : extraType !== 'wide' && extraType !== 'noball';

    const overNum = Math.floor(legalBallsSoFar / 6) + 1;
    const ballInOver = (legalBallsSoFar % 6) + (isLegal ? 1 : 0);

    const runs = input.runs ?? 0;
    const extras = input.extras ?? (extraType === 'wide' || extraType === 'noball' ? 1 : 0);
    const isWicket = Boolean(input.is_wicket);
    const wicketType = isWicket ? input.wicket_type ?? 'caught' : null;

    const defaultBatters =
      innings === 1 ? ['Rohit Sharma', 'Virat Kohli'] : ['Travis Head', 'Mitchell Marsh'];
    const defaultBowler = innings === 1 ? 'Pat Cummins' : 'Jasprit Bumrah';

    const batsman = input.batsman ?? defaultBatters[0];
    const nonStriker = input.non_striker ?? defaultBatters[1];
    const bowler = input.bowler ?? defaultBowler;

    const insertRes = await client.query<BallRecord>(
      `INSERT INTO balls (
         match_id, seq, innings, over_num, ball_in_over, is_legal,
         runs, extras, extra_type, is_wicket, wicket_type,
         batsman, non_striker, bowler
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        matchId,
        nextSeq,
        innings,
        overNum,
        ballInOver,
        isLegal,
        runs,
        extras,
        extraType,
        isWicket,
        wicketType,
        batsman,
        nonStriker,
        bowler,
      ]
    );
    insertedBall = insertRes.rows[0];
    allBalls.push(insertedBall);

    const newLegalCount = legalBallsSoFar + (isLegal ? 1 : 0);
    const newWickets = inningsBalls.filter((b) => b.is_wicket).length + (isWicket ? 1 : 0);
    const inningsTotalRuns =
      inningsBalls.reduce((sum, b) => sum + b.runs + b.extras, 0) + runs + extras;

    // Check if an over just completed (6th legal ball of the over)
    if (isLegal && newLegalCount % 6 === 0) {
      completedOverNum = overNum;
      completedOverInnings = innings;
      completedOverRuns = allBalls
        .filter((b) => b.innings === innings && b.over_num === overNum)
        .reduce((sum, b) => sum + b.runs + b.extras, 0);
    }

    const maxLegalBalls = match.overs_limit * 6;
    const inningsOver = newLegalCount >= maxLegalBalls || newWickets >= 10;

    let nextStatus: MatchRecord['status'] = match.status;
    let nextInnings = match.current_innings;
    let nextTarget = match.target_runs;

    if (innings === 1 && inningsOver) {
      nextInnings = 2;
      nextTarget = inningsTotalRuns + 1;
      endedInnings = 1;
    } else if (
      innings === 2 &&
      (inningsOver || (match.target_runs !== null && inningsTotalRuns >= match.target_runs))
    ) {
      nextStatus = 'completed';
      endedInnings = 2;
    }

    const updRes = await client.query<MatchRecord>(
      `UPDATE matches
       SET status = $1, current_innings = $2, target_runs = $3
       WHERE id = $4
       RETURNING *`,
      [nextStatus, nextInnings, nextTarget, matchId]
    );
    updatedMatch = updRes.rows[0];

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const scorecard = computeMatchScorecard(updatedMatch, allBalls);

  // 1. Immediately publish ball event (never blocked by AI commentary)
  await matchBus.publish(matchId, {
    type: 'ball',
    seq: insertedBall.seq,
    matchId,
    ball: insertedBall,
    scorecard,
  });

  // 2. Non-blocking AI commentary generation + WS update
  void (async () => {
    try {
      const commentary = await generateBallCommentary(insertedBall, updatedMatch.title);
      await pool.query('UPDATE balls SET commentary = $1 WHERE id = $2', [
        commentary,
        insertedBall.id,
      ]);
      await matchBus.publish(matchId, {
        type: 'commentary',
        seq: insertedBall.seq,
        matchId,
        commentary,
      });
    } catch (err) {
      console.error('Async commentary error:', err);
    }
  })();

  // 3. Score predictions if an over just completed
  if (completedOverNum !== null && completedOverInnings !== null) {
    void scoreCompletedOver(matchId, completedOverInnings, completedOverNum, completedOverRuns).catch(
      (err) => console.error('Prediction scoring error:', err)
    );
  }

  // 4. Generate G2 AI innings summary when an innings ends
  if (endedInnings !== null) {
    void (async () => {
      try {
        const team = endedInnings === 1 ? updatedMatch.team_a : updatedMatch.team_b;
        const innScorecard = computeInningsScorecard(allBalls, endedInnings, team);
        const highlights = await generateInningsSummary(innScorecard, updatedMatch.title);
        const summary = {
          innings: endedInnings,
          battingTeam: team,
          runs: innScorecard.runs,
          wickets: innScorecard.wickets,
          overs: innScorecard.overs,
          highlights,
        };
        const col = endedInnings === 1 ? 'innings1_summary' : 'innings2_summary';
        await pool.query(`UPDATE matches SET ${col} = $1 WHERE id = $2`, [
          JSON.stringify(summary),
          matchId,
        ]);
        await matchBus.publish(matchId, {
          type: 'innings_summary',
          matchId,
          innings: endedInnings,
          summary,
        });
      } catch (err) {
        console.error('Innings summary error:', err);
      }
    })();
  }

  // 5. Bonus: Web Push notification on wickets
  if (insertedBall.is_wicket) {
    void sendWicketPushNotifications(
      matchId,
      `WICKET! ${updatedMatch.title}`,
      `${insertedBall.batsman} out (${insertedBall.wicket_type ?? 'out'}) b ${insertedBall.bowler}`
    );
  }

  return { ball: insertedBall, scorecard };
}
