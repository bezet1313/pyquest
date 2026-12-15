import { index, sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { z } from "zod";
import { MAX_STDOUT_LENGTH, type Receipt } from "./game";

export const players = sqliteTable("players", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  avatar: text("avatar").notNull().default("🐍"),
  totalXp: integer("total_xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  streak: integer("streak").notNull().default(0),
  lastActiveDate: text("last_active_date"),
  completedLessons: text("completed_lessons").notNull().default("[]"),
  createdAt: text("created_at").notNull().$defaultFn(() => new Date().toISOString()),
});

// Profile creation cannot set rewards, lesson history or IDs.
export const insertPlayerSchema = z.object({
  name: z.string().trim().min(1).max(64),
  avatar: z.string().trim().min(1).max(32).optional(),
}).strict();
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type Player = typeof players.$inferSelect & { dailyCount?: number };

export const lessonProgress = sqliteTable("lesson_progress", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  playerId: integer("player_id").notNull(),
  lessonId: text("lesson_id").notNull(),
  chapterId: text("chapter_id").notNull(),
  score: integer("score").notNull().default(0),
  maxScore: integer("max_score").notNull().default(100),
  attempts: integer("attempts").notNull().default(0),
  completed: integer("completed", { mode: "boolean" }).notNull().default(false),
  completedAt: text("completed_at"),
});
export type LessonProgress = typeof lessonProgress.$inferSelect;

export const submitAttemptSchema = z.object({
  attemptId: z.string().uuid(),
  playerId: z.number().int().positive().safe(),
  lessonId: z.string().min(1).max(128),
  answers: z.array(z.union([
    z.string().max(2048),
    z.array(z.number().int().nonnegative()).max(100),
    z.object({
      stdout: z.string().max(MAX_STDOUT_LENGTH),
      failed: z.boolean(),
    }).strict(),
  ])).min(1).max(100),
}).strict();

// A separate table lets existing installations keep their lesson summaries.
export const lessonAttempts = sqliteTable("lesson_attempts", {
  attemptId: text("attempt_id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => players.id),
  lessonId: text("lesson_id").notNull(),
  day: text("day").notNull(),
  completed: integer("completed", { mode: "boolean" }).notNull(),
  bestXp: integer("best_xp").notNull(),
  fingerprint: text("fingerprint").notNull(),
  receipt: text("receipt", { mode: "json" }).notNull().$type<Receipt>(),
}, table => [
  index("attempts_daily").on(table.playerId, table.day, table.completed),
  index("attempts_best").on(table.playerId, table.lessonId, table.bestXp),
]);
