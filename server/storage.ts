import { createHash } from "node:crypto";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { and, eq, max } from "drizzle-orm";
import {
  lessonAttempts as attempts, lessonProgress as progress, players,
  type InsertPlayer,
} from "@shared/schema";
import {
  activeStreak, dayKey, evaluateAttempt, legacyBestXp, levelFor, settleAttempt, type Attempt, type Receipt,
} from "@shared/game";

const sqlite = new Database(process.env.PYQUEST_DB_PATH || "data.db");
export const db = drizzle(sqlite);

// Initialize tables
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '🐍',
    total_xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    streak INTEGER NOT NULL DEFAULT 0,
    last_active_date TEXT,
    completed_lessons TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS lesson_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    lesson_id TEXT NOT NULL,
    chapter_id TEXT NOT NULL,
    score INTEGER NOT NULL DEFAULT 0,
    max_score INTEGER NOT NULL DEFAULT 100,
    attempts INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT
  );
  CREATE TABLE IF NOT EXISTS lesson_attempts (
    attempt_id TEXT PRIMARY KEY NOT NULL,
    player_id INTEGER NOT NULL REFERENCES players(id),
    lesson_id TEXT NOT NULL,
    day TEXT NOT NULL,
    completed INTEGER NOT NULL,
    best_xp INTEGER NOT NULL,
    fingerprint TEXT NOT NULL,
    receipt TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS attempts_daily ON lesson_attempts(player_id, day, completed);
  CREATE INDEX IF NOT EXISTS attempts_best ON lesson_attempts(player_id, lesson_id, best_xp);
`);

function lessonsToday(playerId: number, today: string) {
  const rows = db.selectDistinct({ lesson: attempts.lessonId }).from(attempts)
    .where(and(eq(attempts.playerId, playerId), eq(attempts.day, today), eq(attempts.completed, true)))
    .all();
  return new Set(rows.map(row => row.lesson));
}

type AttemptError = { status: 400 | 404 | 409; error: string };

// Acquire the SQLite write lock before reading any existing receipt or best result.
// The score, profile, history and retry receipt all commit or roll back together.
const submit = sqlite.transaction((attempt: Attempt): Receipt | AttemptError => {
  const { playerId, lessonId, attemptId, answers } = attempt;
  const player = db.select().from(players).where(eq(players.id, playerId)).get();
  if (!player) return { status: 404, error: "Nie znaleziono postaci." };

  // Detect accidental reuse of an ID without storing the player's source code.
  const fingerprint = createHash("sha256").update(JSON.stringify([playerId, lessonId, answers])).digest("hex");
  const existing = db.select().from(attempts).where(eq(attempts.attemptId, attemptId)).get();
  if (existing) {
    if (existing.fingerprint !== fingerprint) {
      return { status: 409, error: "Ta próba została już zapisana z innymi odpowiedziami." };
    }
    return existing.receipt;
  }

  let result;
  try {
    result = evaluateAttempt(attempt);
  } catch {
    return { status: 400, error: "Nieprawidłowa lekcja lub odpowiedzi." };
  }

  const today = dayKey();
  const row = db.select().from(progress)
    .where(and(eq(progress.playerId, playerId), eq(progress.lessonId, lessonId))).get();
  const best = db.select({ xp: max(attempts.bestXp) }).from(attempts)
    .where(and(eq(attempts.playerId, playerId), eq(attempts.lessonId, lessonId))).get();

  // An old reset cleared completedLessons but could leave a stale progress record.
  const passedBefore = JSON.parse(player.completedLessons).includes(lessonId);
  const previous = row?.completed && !passedBefore ? undefined : row;
  const previousXp = best?.xp ?? (passedBefore ? legacyBestXp(previous) : 0);
  const { awardedXp, ...profile } = settleAttempt(player, result, previousXp, today);
  db.update(players).set(profile).where(eq(players.id, playerId)).run();

  let score = previous?.score ?? 0;
  if (result.completed && !passedBefore) score = result.score;
  else if (result.completed === passedBefore) score = Math.max(score, result.score);
  const summary = {
    playerId, lessonId, chapterId: result.chapterId,
    attempts: (previous?.attempts ?? 0) + 1,
    completed: passedBefore || result.completed,
    completedAt: previous?.completedAt ?? (result.completed ? new Date().toISOString() : null),
    score,
    maxScore: 100,
  };
  if (row) db.update(progress).set(summary).where(eq(progress.id, row.id)).run();
  else db.insert(progress).values(summary).run();

  const daily = lessonsToday(playerId, today);
  if (result.completed) daily.add(lessonId);
  const receipt: Receipt = {
    awardedXp, totalXp: profile.totalXp, level: profile.level,
    streak: profile.streak,
    dailyCount: daily.size, completed: result.completed, score: result.score,
  };
  db.insert(attempts).values({
    attemptId, playerId, lessonId, day: today,
    completed: result.completed, bestXp: previousXp + awardedXp, fingerprint, receipt,
  }).run();
  return receipt;
});

export const storage = {
  createPlayer(data: InsertPlayer) {
    const player = db.insert(players).values(data).returning().get();
    return { ...player, dailyCount: 0 };
  },
  getPlayer(id: number) {
    const player = db.select().from(players).where(eq(players.id, id)).get();
    if (!player) return undefined;
    return {
      ...player, level: levelFor(player.totalXp),
      streak: activeStreak(player.streak, player.lastActiveDate),
      dailyCount: lessonsToday(id, dayKey()).size,
    };
  },
  resetPlayer(id: number) {
    return db.transaction(tx => {
      const player = tx.update(players).set({
        totalXp: 0, level: 1, streak: 0, completedLessons: "[]", lastActiveDate: null,
      }).where(eq(players.id, id)).returning().get();
      if (!player) return undefined;
      tx.delete(progress).where(eq(progress.playerId, id)).run();
      tx.delete(attempts).where(eq(attempts.playerId, id)).run();
      return { ...player, dailyCount: 0 };
    });
  },
  getLeaderboard() {
    return db.select({
      id: players.id, name: players.name, avatar: players.avatar,
      totalXp: players.totalXp, completedLessons: players.completedLessons,
    }).from(players).all().map(row => ({ ...row, level: levelFor(row.totalXp) }));
  },
  submitAttempt(attempt: Attempt) {
    return submit.immediate(attempt);
  },
  getPlayerProgress(playerId: number) {
    const player = db.select({ ids: players.completedLessons }).from(players)
      .where(eq(players.id, playerId)).get();
    if (!player) return undefined;
    const passed = new Set<string>(JSON.parse(player.ids));
    return db.select().from(progress).where(eq(progress.playerId, playerId)).all()
      .filter(row => !row.completed || passed.has(row.lessonId));
  },
};
