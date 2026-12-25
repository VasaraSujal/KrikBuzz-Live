export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'fan' | 'admin';
}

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
  extra_type: 'wide' | 'noball' | 'bye' | 'legbye' | null;
  is_wicket: boolean;
  wicket_type: string | null;
  batsman: string;
  non_striker: string;
  bowler: string;
  commentary: string | null;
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

export interface InningsSummary {
  innings: number;
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  highlights: string[];
}

export interface ChatMessage {
  id: number;
  match_id: string;
  user_id: string;
  user_name: string;
  text: string;
  created_at: string;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  totalPoints: number;
  predictionsCount: number;
  exactHits: number;
}
