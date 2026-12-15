import { clearArena } from "./arena";
import { curriculum, getLessonById } from "@/data/curriculum";
import { evaluateAttempt, isCorrect, MAX_HP, type Attempt } from "@shared/game";

const PLAYER_ID_KEY = "pyquest_player_id";
const LAST_LESSON_KEY = "pyquest_last_lesson";
const LAST_CHAPTER_KEY = "pyquest_last_chapter";

function get(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function set(key: string, value: string) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
function remove(key: string) {
  try { localStorage.removeItem(key); } catch { /* storage disabled */ }
}

let memoryId: number | null = null;
export function getPlayerId() {
  const id = Number(get(PLAYER_ID_KEY));
  return Number.isSafeInteger(id) && id > 0 ? id : memoryId;
}

export function setPlayerId(id: number) {
  memoryId = id;
  set(PLAYER_ID_KEY, String(id));
}

export function clearPlayer() {
  memoryId = null;
  remove(PLAYER_ID_KEY);
  clearLastLesson();
}

export function setLastLesson(lessonId: string, chapterId: string) {
  set(LAST_LESSON_KEY, lessonId);
  set(LAST_CHAPTER_KEY, chapterId);
}
export function getLastLesson() {
  const lessonId = get(LAST_LESSON_KEY);
  const chapterId = get(LAST_CHAPTER_KEY);
  return lessonId && chapterId ? { lessonId, chapterId } : null;
}
export function clearLastLesson() {
  remove(LAST_LESSON_KEY);
  remove(LAST_CHAPTER_KEY);
}

export type Draft = Attempt & { code?: string };
const draftKey = (playerId: number, lessonId: string) => `pyquest_v1.1_${playerId}_${lessonId}`;

export function newDraft(playerId: number, lessonId: string): Draft {
  // randomUUID is unavailable on some local HTTP installations.
  const attemptId = crypto.randomUUID?.() ?? "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, slot => {
    const digit = crypto.getRandomValues(new Uint8Array(1))[0] & 15;
    return (slot === "x" ? digit : (digit & 3) | 8).toString(16);
  });
  return { playerId, lessonId, attemptId, answers: [] };
}

export function loadDraft(playerId: number, lessonId: string): Draft | null {
  const raw = get(draftKey(playerId, lessonId));
  if (!raw) return null;
  try {
    const draft: Draft = JSON.parse(raw);
    const questions = getLessonById(lessonId)!.lesson.questions;
    if (draft.playerId !== playerId || draft.lessonId !== lessonId ||
        typeof draft.attemptId !== "string" || !Array.isArray(draft.answers) ||
        draft.answers.length > questions.length ||
        (draft.code != null && typeof draft.code !== "string")) return null;
    const mistakes = draft.answers.filter((answer, i) => !isCorrect(questions[i], answer)).length;
    if (draft.answers.length === questions.length || mistakes >= MAX_HP) evaluateAttempt(draft);
    return draft;
  } catch {
    return null;
  }
}

export function saveDraft(draft: Draft) {
  set(draftKey(draft.playerId, draft.lessonId), JSON.stringify(draft));
}

export function finishDraft(draft: Draft) {
  if (loadDraft(draft.playerId, draft.lessonId)?.attemptId !== draft.attemptId) return;
  remove(draftKey(draft.playerId, draft.lessonId));
  if (getPlayerId() === draft.playerId && getLastLesson()?.lessonId === draft.lessonId) clearLastLesson();
}

// Practice is local to this player and does not change campaign scores.
const labKey = (playerId: number, id: string) => `pyquest_lab_${playerId}_${id}`;
export function loadProgram(playerId: number, id: string) {
  return get(labKey(playerId, id));
}
export function saveProgram(playerId: number, id: string, code: string) {
  return set(labKey(playerId, id), code);
}
export function completedMissions(playerId: number) {
  return curriculum.flatMap(c => c.lessons.map(l => l.id))
    .filter(id => get(labKey(playerId, id) + "_passed") === "1");
}
export function passMission(playerId: number, id: string) {
  return set(labKey(playerId, id) + "_passed", "1");
}

export function clearProgress(playerId: number) {
  clearArena(playerId);
  remove("pyquest_rpg2_" + playerId);
  remove(labKey(playerId, "scratch"));
  for (const chapter of curriculum) {
    for (const lesson of chapter.lessons) {
      remove(draftKey(playerId, lesson.id));
      remove(labKey(playerId, lesson.id));
      remove(labKey(playerId, lesson.id) + "_passed");
    }
  }
  clearLastLesson();
  // Obsolete unscoped counters from 1.0 are no longer read.
  remove("pyquest_streak");
  remove("pyquest_streak_date");
}
