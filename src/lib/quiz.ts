export type Question = {
  id: number;
  question: string;
  options: string[];
  correct_answers: number[];
  explanation: string;
  question_type: "single-choice" | "multiple-choice";
  domain: string;
  subdomain?: string;
  sources?: { name: string; url: string }[];
  ja?: { question: string; options: string[]; explanation: string };
  // Raised when the answer or tested fact changes; the seed then resets everyone's stats on this question.
  revision?: number;
};

// A question as GET /api/questions sends it: no answers or explanation until it is graded.
export type Item = Omit<Question, "correct_answers" | "explanation" | "sources" | "ja"> & {
  ja?: { question: string; options: string[] };
  answer_count: number;
};

// What POST /api/answers returns after grading.
export type Result = Pick<Question, "correct_answers" | "explanation" | "sources"> & { correct: boolean; explanation_ja?: string };

// One row of GET /api/me progress: [question_id, attempts, corrects, last_correct (0|1), last_at (unix ms), streak].
export type ProgressRow = [number, number, number, number, number, number];

export type Stat = { attempts: number; corrects: number; lastCorrect: boolean; lastAt: number; streak: number };

// Spaced repetition: after n correct answers in a row, the question is due again after REVIEW_DAYS[n - 1] days.
export const REVIEW_DAYS = [1, 3, 7, 14, 30, 60];
const DAY = 24 * 60 * 60 * 1000;

export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Tells a retry of the same answer from a new one; it only has to differ from the previous answer to the question.
export function newAttemptId(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
}

export function isCorrect(q: Pick<Question, "correct_answers">, selected: number[]): boolean {
  return selected.length === q.correct_answers.length && q.correct_answers.every((i) => selected.includes(i));
}

export function toStats(rows: ProgressRow[]): Map<number, Stat> {
  return new Map(
    rows.map(([id, attempts, corrects, lastCorrect, lastAt, streak]) => [
      id,
      { attempts, corrects, lastCorrect: lastCorrect === 1, lastAt, streak },
    ]),
  );
}

// A question you got wrong last time is due now; one you got right comes back after a growing interval.
export function isDue(s: Stat | undefined, now: number): boolean {
  if (!s) return false;
  if (!s.lastCorrect) return true;
  return now - s.lastAt >= REVIEW_DAYS[Math.min(s.streak, REVIEW_DAYS.length) - 1] * DAY;
}

// Where a question stands for the user; the four states do not overlap.
export type Status = "ok" | "due" | "wrong" | "new";
export function status(s: Stat | undefined, now: number): Status {
  if (!s) return "new";
  if (!s.lastCorrect) return "wrong";
  return isDue(s, now) ? "due" : "ok";
}

// Pick an exam that follows the domain weights (percent); a domain with too few questions is topped up from the rest.
export function pickExam<T extends { domain: string }>(items: T[], weights: Record<string, number>, total: number): T[] {
  const picked: T[] = [];
  for (const [domain, weight] of Object.entries(weights)) {
    picked.push(...shuffle(items.filter((q) => q.domain === domain)).slice(0, Math.round((total * weight) / 100)));
  }
  const rest = shuffle(items.filter((q) => !picked.includes(q)));
  return shuffle([...picked, ...rest].slice(0, total));
}
