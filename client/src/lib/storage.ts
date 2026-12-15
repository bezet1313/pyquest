import {
  activeStreak, dayKey, evaluateAttempt, legacyBestXp, levelFor, settleAttempt,
  type Attempt, type Receipt,
} from "@shared/game";
import type { LessonProgress, Player } from "@shared/schema";

declare global {
  interface Window {
    __NATIVE__?: boolean;
    Capacitor?: { isNativePlatform: () => boolean };
  }
}

export function isNative(): boolean {
  return window.__NATIVE__ === true || window.Capacitor?.isNativePlatform() === true;
}

const STATE_KEY = "pyquest_native_v2";
type Summary = LessonProgress & { bestXp?: number; lastPassedDay?: string };
type LocalState = {
  players: Player[];
  progress: Summary[];
  attempts: { playerId: number; attemptId: string; fingerprint: string; receipt: Receipt }[];
};

// Read the old arrays until the first successful write. Never replace an unreadable save.
function load(): LocalState {
  const saved = localStorage.getItem(STATE_KEY);
  if (saved !== null) return JSON.parse(saved);

  const players: Player[] = JSON.parse(localStorage.getItem("pyquest_player") ?? "[]");
  const progress: Summary[] = JSON.parse(localStorage.getItem("pyquest_progress") ?? "[]");
  // A legacy reset could leave completed progress behind after clearing the profile.
  const current = progress.filter((entry) => {
    const player = players.find((p) => p.id === entry.playerId);
    return player && (!entry.completed || JSON.parse(player.completedLessons).includes(entry.lessonId));
  });
  return { players, progress: current, attempts: [] };
}

function save(state: LocalState) {
  // One write means an out-of-quota error cannot save XP without its matching receipt.
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function findPlayer(state: LocalState, id: number) {
  const player = state.players.find((p) => p.id === id);
  if (!player) throw new Error("404: Nie znaleziono postaci.");
  return player;
}

function dailyCount(state: LocalState, id: number, today: string) {
  return state.progress.filter((p) => p.playerId === id && p.lastPassedDay === today).length;
}

function nextId(rows: { id: number }[]) {
  return rows.reduce((id, row) => Math.max(id, row.id + 1), Date.now());
}

const initialProgress = {
  totalXp: 0, level: 1, streak: 0, lastActiveDate: null, completedLessons: "[]",
};

export const nativeApi = {
  createPlayer(data: Pick<Player, "name" | "avatar">): Player {
    const name = data.name.trim();
    const avatar = data.avatar.trim();
    if (!name || name.length > 64 || !avatar || avatar.length > 32) {
      throw new Error("400: Nieprawidłowe dane postaci.");
    }
    const state = load();
    const player = {
      id: nextId(state.players),
      name, avatar,
      ...initialProgress,
      createdAt: new Date().toISOString(),
    };
    state.players.push(player);
    save(state);
    return { ...player, dailyCount: 0 };
  },

  getPlayer(id: number): Player {
    const state = load();
    const player = findPlayer(state, id);
    return {
      ...player,
      level: levelFor(player.totalXp),
      streak: activeStreak(player.streak, player.lastActiveDate),
      dailyCount: dailyCount(state, id, dayKey()),
    };
  },

  resetPlayer(id: number): Player {
    const state = load();
    const player = findPlayer(state, id);
    Object.assign(player, initialProgress);
    state.progress = state.progress.filter((p) => p.playerId !== id);
    state.attempts = state.attempts.filter((a) => a.playerId !== id);
    save(state);
    return { ...player, dailyCount: 0 };
  },

  getAllPlayers() {
    return load().players
      .sort((a, b) => b.totalXp - a.totalXp)
      .map(({ id, name, avatar, totalXp, completedLessons }) =>
        ({ id, name, avatar, totalXp, level: levelFor(totalXp), completedLessons }));
  },

  async saveProgress(attempt: Attempt): Promise<Receipt> {
    const { playerId, lessonId, attemptId, answers } = attempt;
    // Keep retries verifiable without retaining the user's source code.
    const input = new TextEncoder().encode(JSON.stringify([playerId, lessonId, answers]));
    const digest = await crypto.subtle.digest("SHA-256", input);
    const fingerprint = btoa(String.fromCharCode(...new Uint8Array(digest)));
    const state = load();
    const player = findPlayer(state, playerId);
    const previous = state.attempts.find((a) => a.attemptId === attemptId);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new Error("409: Ta próba została już zapisana z innymi odpowiedziami.");
      return previous.receipt;
    }

    const result = evaluateAttempt(attempt);
    const today = dayKey();
    const prior = state.progress.find((p) => p.playerId === playerId && p.lessonId === lessonId);
    const passed = JSON.parse(player.completedLessons).includes(lessonId);
    const bestXp = prior?.bestXp ?? (passed ? legacyBestXp(prior) : 0);
    const { awardedXp, ...updated } = settleAttempt(player, result, bestXp, today);
    Object.assign(player, updated);

    const summary: Summary = prior ?? {
      id: nextId(state.progress), playerId, lessonId, chapterId: result.chapterId,
      score: 0, maxScore: 100, attempts: 0, completed: false, completedAt: null,
    };
    if (!prior) state.progress.push(summary);
    summary.attempts += 1;
    summary.bestXp = bestXp + awardedXp;
    if (result.completed && !passed) summary.score = result.score;
    else if (result.completed === passed) summary.score = Math.max(summary.score, result.score);
    summary.completed = passed || result.completed;
    if (result.completed) {
      summary.completedAt ??= new Date().toISOString();
      summary.lastPassedDay = today;
    }

    const receipt = {
      awardedXp, totalXp: player.totalXp, level: player.level,
      streak: activeStreak(player.streak, player.lastActiveDate, today),
      dailyCount: dailyCount(state, playerId, today),
      completed: result.completed, score: result.score,
    };
    state.attempts.push({ playerId, attemptId, fingerprint, receipt });
    save(state);
    return receipt;
  },

  getProgress(playerId: number): LessonProgress[] {
    const state = load();
    return state.progress.filter((p) => p.playerId === playerId)
      .map(({ bestXp, lastPassedDay, ...summary }) => summary);
  },
};
