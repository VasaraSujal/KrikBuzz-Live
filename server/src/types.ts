export type UserRole = 'fan' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye' | null;

export interface BallRecord {
  id?: number;
  match_id: string;
  seq: number;
  innings: number;
  over_num: number;
  ball_in_over: number;
  is_legal: boolean;
  runs: number;
  extras: number;
  extra_type: ExtraType;
  is_wicket: boolean;
  wicket_type: string | null;
  batsman: string;
  non_striker: string;
  bowler: string;
  commentary: string | null;
  created_at?: string;
}

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface MatchRecord {
  id: string;
  title: string;
  team_a: string;
  team_b: string;
  status: 'upcoming' | 'live' | 'completed';
  current_innings: number;
  overs_limit: number;
  target_runs: number | null;
  innings1_summary: InningsSummary | null;
  innings2_summary: InningsSummary | null;
}

export interface InningsSummary {
  innings: number;
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  highlights: string[];
}

export interface BatterStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal: string | null;
}

export interface BowlerStat {
  name: string;
  legalBalls: number;
  overs: string;
  runs: number;
  wickets: number;
}

export interface InningsScorecard {
  innings: number;
  battingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  currentOver: number;
  batters: BatterStat[];
  bowlers: BowlerStat[];
  overRuns: Record<number, number>;
}

export interface MatchScorecard {
  matchId: string;
  title: string;
  teamA: string;
  teamB: string;
  status: 'upcoming' | 'live' | 'completed';
  currentInnings: number;
  oversLimit: number;
  targetRuns: number | null;
  lastSeq: number;
  innings1: InningsScorecard;
  innings2: InningsScorecard;
  resultText: string | null;
}
