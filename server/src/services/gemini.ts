import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';
import type { BallRecord, InningsScorecard, MatchScorecard } from '../types.js';

const MODEL = 'gemini-2.5-flash';

let genaiClient: GoogleGenAI | null = null;
function getClient(): GoogleGenAI | null {
  if (!config.geminiApiKey) return null;
  if (!genaiClient) {
    genaiClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return genaiClient;
}

const BANNED_PATTERNS = [
  /\b(fuck|fucking|shit|bitch|asshole|bastard|dick|cunt|whore|slut|retard)\b/i,
  /\b(kill yourself|kys|die)\b/i,
];

export function deterministicBallCommentary(ball: BallRecord): string {
  const overLabel = `${ball.over_num - 1}.${ball.ball_in_over}`;
  if (ball.is_wicket) {
    return `${overLabel} WICKET! ${ball.bowler} removes ${ball.batsman} (${ball.wicket_type ?? 'out'})!`;
  }
  if (ball.extra_type === 'wide') {
    return `${overLabel} Wide ball from ${ball.bowler}, ${ball.extras} extra run${ball.extras > 1 ? 's' : ''}.`;
  }
  if (ball.extra_type === 'noball') {
    return `${overLabel} No ball! ${ball.batsman} picks up ${ball.runs} off the delivery.`;
  }
  if (ball.runs === 6) {
    return `${overLabel} SIX! ${ball.batsman} launches ${ball.bowler} into the stands!`;
  }
  if (ball.runs === 4) {
    return `${overLabel} FOUR! Crisp boundary by ${ball.batsman} off ${ball.bowler}.`;
  }
  if (ball.runs === 0) {
    return `${overLabel} Dot ball, tight line from ${ball.bowler} to ${ball.batsman}.`;
  }
  return `${overLabel} ${ball.batsman} works ${ball.bowler} for ${ball.runs} run${ball.runs > 1 ? 's' : ''}.`;
}

export async function generateBallCommentary(ball: BallRecord, matchTitle: string): Promise<string> {
  const client = getClient();
  if (!client) {
    return deterministicBallCommentary(ball);
  }

  try {
    const prompt = [
      `You are a live cricket commentator for "${matchTitle}".`,
      'Write ONE punchy, exciting commentary line (max 22 words) using ONLY the delivery facts below.',
      'Do not invent any player stats, match totals, or events not in the JSON.',
      `Delivery JSON: ${JSON.stringify({
        over: `${ball.over_num - 1}.${ball.ball_in_over}`,
        batsman: ball.batsman,
        bowler: ball.bowler,
        runs: ball.runs,
        extras: ball.extras,
        extraType: ball.extra_type,
        isWicket: ball.is_wicket,
        wicketType: ball.wicket_type,
      })}`,
    ].join('\n');

    const response = await client.models.generateContent({
      model: MODEL,
      contents: prompt,
    });
    const text = response.text?.trim();
    return text && text.length > 0 ? text.replace(/\n+/g, ' ') : deterministicBallCommentary(ball);
  } catch {
    return deterministicBallCommentary(ball);
  }
}

export async function moderateChatMessage(
  text: string
): Promise<{ allowed: boolean; reason?: string }> {
  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(text)) {
      return { allowed: false, reason: 'Message blocked for abusive or harmful language.' };
    }
  }

  const client = getClient();
  if (!client) {
    return { allowed: true };
  }

  try {
    const prompt = [
      'You are a strict chat moderator for a live sports fan chat.',
      'Respond with ONLY valid JSON: {"allowed": true} or {"allowed": false, "reason": "..."}.',
      'Block profanity, slurs, hate speech, harassment, threats, or spam.',
      'Allow normal cricket banter, cheering, and mild rivalry.',
      `Message: ${JSON.stringify(text)}`,
    ].join('\n');

    const response = await client.models.generateContent({
      model: MODEL,
      contents: prompt,
    });
    const raw = response.text?.trim() ?? '';
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { allowed?: boolean; reason?: string };
      if (parsed.allowed === false) {
        return {
          allowed: false,
          reason: parsed.reason ?? 'Message flagged by AI moderation.',
        };
      }
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

export function deterministicAnswer(question: string, scorecard: MatchScorecard): string {
  const q = question.toLowerCase();
  const activeInnings =
    scorecard.currentInnings === 2 ? scorecard.innings2 : scorecard.innings1;
  const allBatters = [...scorecard.innings1.batters, ...scorecard.innings2.batters];
  const allBowlers = [...scorecard.innings1.bowlers, ...scorecard.innings2.bowlers];

  if (allBatters.length === 0 && allBowlers.length === 0) {
    return 'No balls have been bowled in this match yet, so I cannot answer match stats questions yet.';
  }

  if (q.includes('top scorer') || q.includes('highest scorer') || q.includes('most runs')) {
    const sorted = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
    const top = sorted[0];
    return `${top.name} is the top scorer so far with ${top.runs} runs off ${top.balls} balls.`;
  }

  if (q.includes('most wickets') || q.includes('top bowler') || q.includes('best bowler')) {
    const sorted = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs);
    const top = sorted[0];
    return `${top.name} leads the bowling with ${top.wickets} wicket${top.wickets === 1 ? '' : 's'} for ${top.runs} runs in ${top.overs} overs.`;
  }

  if (q.includes('score') || q.includes('run rate') || q.includes('overs')) {
    return `${activeInnings.battingTeam} are ${activeInnings.runs}/${activeInnings.wickets} in ${activeInnings.overs} overs (run rate ${activeInnings.runRate}).`;
  }

  if (q.includes('target')) {
    if (scorecard.targetRuns) {
      return `The target is ${scorecard.targetRuns} runs.`;
    }
    return 'There is no target yet because the first innings is still in progress.';
  }

  return 'I can only answer questions about this match using recorded ball-by-ball data (scores, top scorers, bowlers, overs, and target). That specific information is not available in the match data.';
}

export async function answerMatchQuestion(
  question: string,
  scorecard: MatchScorecard,
  recentBalls: BallRecord[]
): Promise<string> {
  const client = getClient();
  if (!client) {
    return deterministicAnswer(question, scorecard);
  }

  try {
    const facts = {
      match: {
        title: scorecard.title,
        status: scorecard.status,
        currentInnings: scorecard.currentInnings,
        oversLimit: scorecard.oversLimit,
        targetRuns: scorecard.targetRuns,
        resultText: scorecard.resultText,
      },
      innings1: scorecard.innings1,
      innings2: scorecard.innings2,
      recentBalls: recentBalls.slice(-12).map((b) => ({
        seq: b.seq,
        innings: b.innings,
        over: `${b.over_num - 1}.${b.ball_in_over}`,
        batsman: b.batsman,
        bowler: b.bowler,
        runs: b.runs,
        extras: b.extras,
        isWicket: b.is_wicket,
      })),
    };

    const prompt = [
      'You are Krikbuzz AI Match Assistant.',
      'STRICT RULES:',
      '1. Answer ONLY using the JSON match facts provided below.',
      '2. NEVER invent, estimate, or extrapolate any number, player, or event.',
      '3. If the provided JSON does not contain enough information to answer the question (e.g. weather, future events, players not in the data, external trivia), explicitly refuse and state that the stored match data cannot answer it.',
      '4. Keep the answer concise (1-3 sentences).',
      '',
      `Match Facts JSON: ${JSON.stringify(facts)}`,
      '',
      `User Question: ${question}`,
    ].join('\n');

    const response = await client.models.generateContent({
      model: MODEL,
      contents: prompt,
    });
    const text = response.text?.trim();
    return text && text.length > 0 ? text : deterministicAnswer(question, scorecard);
  } catch {
    return deterministicAnswer(question, scorecard);
  }
}

export async function generateInningsSummary(
  inningsScorecard: InningsScorecard,
  matchTitle: string
): Promise<string[]> {
  const topBatter = [...inningsScorecard.batters].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...inningsScorecard.bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  )[0];

  const fallback = [
    `${inningsScorecard.battingTeam} posted ${inningsScorecard.runs}/${inningsScorecard.wickets} in ${inningsScorecard.overs} overs (RR ${inningsScorecard.runRate}).`,
    topBatter
      ? `Top batter: ${topBatter.name} with ${topBatter.runs} (${topBatter.balls}b, ${topBatter.fours}x4, ${topBatter.sixes}x6).`
      : 'No batting highlights recorded.',
    topBowler
      ? `Pick of the bowlers: ${topBowler.name} with ${topBowler.wickets}/${topBowler.runs} in ${topBowler.overs} overs.`
      : 'No bowling highlights recorded.',
  ];

  const client = getClient();
  if (!client) return fallback;

  try {
    const prompt = [
      `Summarize this completed innings for "${matchTitle}" in EXACTLY 3 short bullet highlights using ONLY the JSON below.`,
      'Return ONLY a JSON array of 3 strings.',
      `Innings JSON: ${JSON.stringify(inningsScorecard)}`,
    ].join('\n');

    const response = await client.models.generateContent({
      model: MODEL,
      contents: prompt,
    });
    const raw = response.text?.trim() ?? '';
    const match = raw.match(/\[[\s\S]*\]/);
    if (match) {
      const arr = JSON.parse(match[0]) as unknown[];
      const highlights = arr.filter((x): x is string => typeof x === 'string').slice(0, 3);
      if (highlights.length === 3) return highlights;
    }
    return fallback;
  } catch {
    return fallback;
  }
}
