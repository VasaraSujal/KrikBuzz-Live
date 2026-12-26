import { config } from '../config.js';
import type { NewBallInput } from './matchEngine.js';
import { getMatch, getMatchScorecard, recordBall, resetMatch } from './matchEngine.js';

const TEAM_A_BATTERS = [
  'Rohit Sharma',
  'Virat Kohli',
  'Suryakumar Yadav',
  'Rishabh Pant',
  'Hardik Pandya',
  'Ravindra Jadeja',
];
const TEAM_B_BATTERS = [
  'Travis Head',
  'Mitchell Marsh',
  'Glenn Maxwell',
  'Marcus Stoinis',
  'Tim David',
  'Josh Inglis',
];
const TEAM_A_BOWLERS = ['Jasprit Bumrah', 'Arshdeep Singh', 'Kuldeep Yadav', 'Hardik Pandya'];
const TEAM_B_BOWLERS = ['Pat Cummins', 'Mitchell Starc', 'Josh Hazlewood', 'Adam Zampa'];

export function generateRealisticBall(
  innings: number,
  wicketsLost: number,
  legalBalls: number
): NewBallInput {
  const batters = innings === 1 ? TEAM_A_BATTERS : TEAM_B_BATTERS;
  const bowlers = innings === 1 ? TEAM_B_BOWLERS : TEAM_A_BOWLERS;

  const strikerIdx = Math.min(wicketsLost, batters.length - 1);
  const nonStrikerIdx = Math.min(wicketsLost + 1, batters.length - 1);
  const overIdx = Math.floor(legalBalls / 6);
  const bowler = bowlers[overIdx % bowlers.length];

  const roll = Math.random();
  if (roll < 0.05) {
    return {
      runs: 0,
      extras: 1,
      extra_type: 'wide',
      is_legal: false,
      batsman: batters[strikerIdx],
      non_striker: batters[nonStrikerIdx],
      bowler,
    };
  }
  if (roll < 0.07) {
    return {
      runs: 1,
      extras: 1,
      extra_type: 'noball',
      is_legal: false,
      batsman: batters[strikerIdx],
      non_striker: batters[nonStrikerIdx],
      bowler,
    };
  }
  if (roll < 0.14) {
    const types = ['caught', 'bowled', 'lbw'];
    return {
      runs: 0,
      extras: 0,
      is_wicket: true,
      wicket_type: types[Math.floor(Math.random() * types.length)],
      is_legal: true,
      batsman: batters[strikerIdx],
      non_striker: batters[nonStrikerIdx],
      bowler,
    };
  }
  if (roll < 0.42) {
    return {
      runs: 0,
      is_legal: true,
      batsman: batters[strikerIdx],
      non_striker: batters[nonStrikerIdx],
      bowler,
    };
  }
  if (roll < 0.68) {
    return {
      runs: 1,
      is_legal: true,
      batsman: batters[strikerIdx],
      non_striker: batters[nonStrikerIdx],
      bowler,
    };
  }
  if (roll < 0.80) {
    return {
      runs: 2,
      is_legal: true,
      batsman: batters[strikerIdx],
      non_striker: batters[nonStrikerIdx],
      bowler,
    };
  }
  if (roll < 0.92) {
    return {
      runs: 4,
      is_legal: true,
      batsman: batters[strikerIdx],
      non_striker: batters[nonStrikerIdx],
      bowler,
    };
  }
  return {
    runs: 6,
    is_legal: true,
    batsman: batters[strikerIdx],
    non_striker: batters[nonStrikerIdx],
    bowler,
  };
}

export async function simulateNextBall(matchId: string) {
  const match = await getMatch(matchId);
  if (!match) throw new Error(`Match ${matchId} not found`);

  if (match.status === 'completed') {
    await resetMatch(matchId);
  }

  const scorecard = await getMatchScorecard(matchId);
  const inn =
    scorecard && scorecard.currentInnings === 2 ? scorecard.innings2 : scorecard?.innings1;
  const ballInput = generateRealisticBall(
    scorecard?.currentInnings ?? 1,
    inn?.wickets ?? 0,
    inn?.legalBalls ?? 0
  );

  return recordBall(matchId, ballInput);
}

let demoTimer: NodeJS.Timeout | null = null;
let demoBusy = false;
const IDLE_PAUSE_MS = 3 * 60 * 1000;
let lastActivityMs = Date.now();
let isPaused = false;
let activeWsConnections = 0;

export function registerWsClient(delta: 1 | -1): void {
  activeWsConnections = Math.max(0, activeWsConnections + delta);
  if (delta === 1) {
    touchMatchActivity();
  }
}

export function touchMatchActivity(): void {
  const wasPaused = isPaused;
  lastActivityMs = Date.now();
  isPaused = false;
  if (wasPaused && config.enableDemoSimulator && !demoBusy) {
    demoBusy = true;
    void simulateNextBall('demo')
      .catch((err) => console.error('Demo simulator resume tick error:', err))
      .finally(() => {
        demoBusy = false;
      });
  }
}

export function startDemoSimulator(): void {
  if (!config.enableDemoSimulator || demoTimer) return;

  lastActivityMs = Date.now();
  const intervalMs = Math.max(500, Math.min(config.demoBallIntervalMs, 2900));
  demoTimer = setInterval(() => {
    if (demoBusy) return;
    if (activeWsConnections === 0 && Date.now() - lastActivityMs > IDLE_PAUSE_MS) {
      isPaused = true;
      return;
    }
    isPaused = false;
    demoBusy = true;
    void simulateNextBall('demo')
      .catch((err) => console.error('Demo simulator tick error:', err))
      .finally(() => {
        demoBusy = false;
      });
  }, intervalMs);

  console.log(`[${config.instanceId}] Demo match simulator running every ${intervalMs}ms`);
}

export function stopDemoSimulator(): void {
  if (demoTimer) {
    clearInterval(demoTimer);
    demoTimer = null;
  }
}
