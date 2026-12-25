import type {
  BallRecord,
  BatterStat,
  BowlerStat,
  InningsScorecard,
  MatchRecord,
  MatchScorecard,
} from '../types.js';

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const remBalls = legalBalls % 6;
  return `${completedOvers}.${remBalls}`;
}

export function computeInningsScorecard(
  balls: BallRecord[],
  innings: number,
  battingTeam: string
): InningsScorecard {
  const inningsBalls = balls.filter((b) => b.innings === innings);
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  const battersMap = new Map<string, BatterStat>();
  const bowlersMap = new Map<string, BowlerStat>();
  const overRuns: Record<number, number> = {};

  const getBatter = (name: string): BatterStat => {
    let b = battersMap.get(name);
    if (!b) {
      b = { name, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissal: null };
      battersMap.set(name, b);
    }
    return b;
  };

  const getBowler = (name: string): BowlerStat => {
    let bw = bowlersMap.get(name);
    if (!bw) {
      bw = { name, legalBalls: 0, overs: '0.0', runs: 0, wickets: 0 };
      bowlersMap.set(name, bw);
    }
    return bw;
  };

  for (const ball of inningsBalls) {
    const totalBallRuns = ball.runs + ball.extras;
    runs += totalBallRuns;
    overRuns[ball.over_num] = (overRuns[ball.over_num] ?? 0) + totalBallRuns;

    if (ball.is_legal) {
      legalBalls += 1;
    }

    const batter = getBatter(ball.batsman);
    getBatter(ball.non_striker);
    if (ball.extra_type !== 'wide') {
      batter.balls += 1;
    }
    batter.runs += ball.runs;
    if (ball.runs === 4) batter.fours += 1;
    if (ball.runs === 6) batter.sixes += 1;

    const bowler = getBowler(ball.bowler);
    if (ball.is_legal) {
      bowler.legalBalls += 1;
      bowler.overs = formatOvers(bowler.legalBalls);
    }
    // Byes & legbyes do not count against bowler runs conceded
    if (ball.extra_type !== 'bye' && ball.extra_type !== 'legbye') {
      bowler.runs += totalBallRuns;
    }

    if (ball.is_wicket) {
      wickets += 1;
      batter.isOut = true;
      batter.dismissal = ball.wicket_type ?? 'out';
      if (ball.wicket_type !== 'run out') {
        bowler.wickets += 1;
      }
    }
  }

  const runRate = legalBalls > 0 ? Number(((runs / legalBalls) * 6).toFixed(2)) : 0;
  const currentOver = Math.floor(legalBalls / 6) + 1;

  return {
    innings,
    battingTeam,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate,
    currentOver,
    batters: Array.from(battersMap.values()),
    bowlers: Array.from(bowlersMap.values()),
    overRuns,
  };
}

export function computeMatchScorecard(match: MatchRecord, balls: BallRecord[]): MatchScorecard {
  const ordered = [...balls].sort((a, b) => a.seq - b.seq);
  const innings1 = computeInningsScorecard(ordered, 1, match.team_a);
  const innings2 = computeInningsScorecard(ordered, 2, match.team_b);
  const lastSeq = ordered.length > 0 ? ordered[ordered.length - 1].seq : 0;

  let resultText: string | null = null;
  if (match.status === 'completed') {
    if (innings2.runs > innings1.runs) {
      const wicketsLeft = 10 - innings2.wickets;
      resultText = `${match.team_b} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
    } else if (innings1.runs > innings2.runs) {
      const margin = innings1.runs - innings2.runs;
      resultText = `${match.team_a} won by ${margin} run${margin === 1 ? '' : 's'}`;
    } else {
      resultText = 'Match tied';
    }
  }

  return {
    matchId: match.id,
    title: match.title,
    teamA: match.team_a,
    teamB: match.team_b,
    status: match.status,
    currentInnings: match.current_innings,
    oversLimit: match.overs_limit,
    targetRuns: match.target_runs,
    lastSeq,
    innings1,
    innings2,
    resultText,
  };
}
