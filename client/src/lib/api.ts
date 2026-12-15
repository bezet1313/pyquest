import type { Attempt, Receipt } from "@shared/game";
import type { LessonProgress, Player } from "@shared/schema";
import { apiRequest } from "./queryClient";
import { isNative, nativeApi } from "./storage";

export type LeaderboardPlayer = Pick<Player, "id" | "name" | "avatar" | "totalXp" | "level" | "completedLessons">;

export const api = {
  async createPlayer(data: Pick<Player, "name" | "avatar">): Promise<Player> {
    if (isNative()) return nativeApi.createPlayer(data);
    return apiRequest("POST", "/api/players", data);
  },

  async getPlayer(id: number): Promise<Player> {
    if (isNative()) return nativeApi.getPlayer(id);
    return apiRequest("GET", `/api/players/${id}`);
  },

  async resetPlayer(id: number): Promise<Player> {
    if (isNative()) return nativeApi.resetPlayer(id);
    return apiRequest("PATCH", `/api/players/${id}`, { reset: true });
  },

  async getAllPlayers(): Promise<LeaderboardPlayer[]> {
    if (isNative()) return nativeApi.getAllPlayers();
    return apiRequest("GET", "/api/players");
  },

  async saveProgress(attempt: Attempt): Promise<Receipt> {
    if (isNative()) return nativeApi.saveProgress(attempt);
    const { attemptId, playerId, lessonId, answers } = attempt;
    return apiRequest("POST", "/api/progress", { attemptId, playerId, lessonId, answers });
  },

  async getProgress(playerId: number): Promise<LessonProgress[]> {
    if (isNative()) return nativeApi.getProgress(playerId);
    return apiRequest("GET", `/api/progress/${playerId}`);
  },
};
