import { getLessonById, type Question } from "../client/src/data/curriculum";

export const MAX_HP = 3;
export const XP_PER_LEVEL = 75;
export const MAX_LEVEL = 10;
export const levelFor = (xp: number) => Math.min(MAX_LEVEL, Math.floor(xp / XP_PER_LEVEL) + 1);
export const requiredHits = (total: number) => Math.ceil((total * 2) / 3);
export const perfectBonus = (points: number) => Math.round(points / 4);

export const MAX_STDOUT_LENGTH = 4096;
export type CodeAnswer = { stdout: string; failed: boolean };
export type Answer = string | number[] | CodeAnswer;
export type Attempt = {
  attemptId: string;
  playerId: number;
  lessonId: string;
  answers: Answer[];
};
export type Receipt = {
  awardedXp: number;
  totalXp: number;
  level: number;
  streak: number;
  dailyCount: number;
  completed: boolean;
  score: number;
};

// Keep source code and interpreter diagnostics on the device. Python counts
// Unicode code points, but the payload limit is in JavaScript UTF-16 units.
export function codeAnswer(result: { stdout: string; truncated: boolean; error?: unknown }): CodeAnswer {
  return {
    stdout: result.stdout.slice(0, MAX_STDOUT_LENGTH),
    failed: result.error != null || result.truncated || result.stdout.length > MAX_STDOUT_LENGTH,
  };
}

function isCodeAnswer(value: Answer): value is CodeAnswer {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === 2 && typeof value.failed === "boolean" &&
    typeof value.stdout === "string" && value.stdout.length <= MAX_STDOUT_LENGTH;
}

// Saved 1.1 attempts for the only code question then available contain a
// string. Preserve their original scoring on retry without running any code.
const LEGACY_PRINT_ID = "hw-q3";
function matchesLegacyPrint(code: string, expected: string | undefined) {
  const lines = code.split(/\r?\n/).filter(line => !/^\s*(#.*)?$/.test(line));
  if (lines.length !== 1 || !expected) return false;
  const call = /^print[ \t]*\([ \t]*(["'])([^"'\\]*)\1[ \t]*\)[ \t]*;?[ \t]*(?:#.*)?$/.exec(lines[0]);
  return call?.[2] === expected;
}

export function isCorrect(q: Question, answer: Answer): boolean {
  switch (q.type) {
    case "quiz":
      return Boolean(q.options?.some(o => o.id === answer && o.correct));
    case "fill":
      return typeof answer === "string" && Boolean(q.correctFill?.some(f => answer.trim() === f.trim()));
    case "code":
      if (typeof answer === "string") {
        return q.id === LEGACY_PRINT_ID && matchesLegacyPrint(answer, q.expectedOutput);
      }
      // Match evaluate.py: remove one final LF, preserving spaces and blank lines.
      return isCodeAnswer(answer) && !answer.failed &&
        answer.stdout.replace(/\n$/, "") === q.expectedOutput;
    case "order":
      return Array.isArray(answer) && answer.length === q.correctOrder?.length &&
        answer.every((id, i) => id === q.correctOrder?.[i]);
  }
}

export function evaluateAttempt(attempt: Attempt) {
  const found = getLessonById(attempt.lessonId);
  if (!found) throw new Error("Nieznana lekcja");
  const { questions } = found.lesson;
  const { answers } = attempt;
  if (!Array.isArray(answers) || !answers.length || answers.length > questions.length) {
    throw new Error("Nieprawidłowa liczba odpowiedzi");
  }

  let hits = 0;
  let points = 0;
  let codePassed = true;
  for (const [i, answer] of answers.entries()) {
    const q = questions[i];
    if (i - hits >= MAX_HP) throw new Error("Próba już zakończona");
    if (q.type === "order") {
      const size = q.orderLines!.length;
      if (!Array.isArray(answer) || answer.length !== size || new Set(answer).size !== size ||
          answer.some(item => !Number.isInteger(item) || item < 0 || item >= size)) {
        throw new Error("Nieprawidłowe ułożenie linii");
      }
    } else if (q.type === "code" && typeof answer !== "string") {
      if (!isCodeAnswer(answer)) throw new Error("Nieprawidłowy wynik programu");
    } else if (typeof answer !== "string" || !answer.trim() || answer.length > 2048 ||
        (q.type === "code" && q.id !== LEGACY_PRINT_ID) ||
        (q.type === "quiz" && !q.options?.some(opt => opt.id === answer))) {
      throw new Error("Nieprawidłowa odpowiedź");
    }
    if (isCorrect(q, answer)) {
      hits++;
      points += q.xp;
    } else if (q.type === "code") {
      codePassed = false;
    }
  }

  const survived = answers.length - hits < MAX_HP;
  if (survived && answers.length !== questions.length) throw new Error("Nieukończona próba");
  const completed = survived && codePassed && hits >= requiredHits(questions.length);
  const bonus = hits === questions.length ? perfectBonus(points) : 0;
  return {
    lessonId: found.lesson.id,
    chapterId: found.chapter.id,
    score: Math.round(hits * 100 / questions.length),
    completed,
    xp: completed ? points + bonus : 0,
    bonus,
  };
}

// A single game day for the Polish edition, also across daylight saving changes.
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" });
export function dayKey(now = new Date()) {
  return calendar.format(now);
}

export function activeStreak(streak: number, last: string | null, today = dayKey()) {
  if (!last) return 0;
  const gap = Date.parse(today) - Date.parse(last);
  return gap === 0 || gap === 86400000 ? streak : 0;
}

export function legacyBestXp(progress?: {completed: boolean; score: number; maxScore: number}) {
  return progress?.completed && progress.maxScore > 0
    ? Math.round(50 * progress.score / progress.maxScore) : Number.MAX_SAFE_INTEGER;
}

type Progress = { totalXp: number; completedLessons: string; streak: number; lastActiveDate: string | null };
export function settleAttempt(player: Progress, result: ReturnType<typeof evaluateAttempt>,
                              previousBestXp: number, today: string) {
  const ids = new Set<string>(JSON.parse(player.completedLessons));
  const awardedXp = result.completed ? Math.max(0, result.xp - previousBestXp) : 0;
  const totalXp = player.totalXp + awardedXp;
  let streak = activeStreak(player.streak, player.lastActiveDate, today);
  let lastActiveDate = player.lastActiveDate;
  if (result.completed) {
    ids.add(result.lessonId);
    if (lastActiveDate !== today || !streak) streak++;
    lastActiveDate = today;
  }
  return {
    totalXp, awardedXp, level: levelFor(totalXp), streak, lastActiveDate,
    completedLessons: JSON.stringify([...ids]),
  };
}
