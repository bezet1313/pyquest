import type { Express } from "express";
import type { Server } from "http";
import { z } from "zod";
import { insertPlayerSchema, submitAttemptSchema } from "@shared/schema";
import { storage } from "./storage";

const resetSchema = z.object({ reset: z.literal(true) }).strict();
const playerId = z.coerce.number().int().positive().safe();

export function registerRoutes(_httpServer: Server, app: Express) {
  app.post("/api/players", (req, res) => {
    const input = insertPlayerSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Nieprawidłowe dane postaci." });
    res.json(storage.createPlayer(input.data));
  });

  app.get("/api/players/:id", (req, res) => {
    const id = playerId.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ error: "Nieprawidłowe ID." });
    const player = storage.getPlayer(id.data);
    if (!player) return res.status(404).json({ error: "Nie znaleziono postaci." });
    res.json(player);
  });

  app.patch("/api/players/:id", (req, res) => {
    const id = playerId.safeParse(req.params.id);
    if (!id.success || !resetSchema.safeParse(req.body).success) {
      return res.status(400).json({ error: "Nieprawidłowe żądanie resetu." });
    }
    const player = storage.resetPlayer(id.data);
    if (!player) return res.status(404).json({ error: "Nie znaleziono postaci." });
    res.json(player);
  });

  app.get("/api/players", (_req, res) => {
    res.json(storage.getLeaderboard());
  });

  app.post("/api/progress", (req, res) => {
    const input = submitAttemptSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Nieprawidłowe dane próby." });
    const result = storage.submitAttempt(input.data);
    if ("error" in result) return res.status(result.status).json({ error: result.error });
    res.json(result);
  });

  app.get("/api/progress/:playerId", (req, res) => {
    const id = playerId.safeParse(req.params.playerId);
    if (!id.success) return res.status(400).json({ error: "Nieprawidłowe ID." });
    const progress = storage.getPlayerProgress(id.data);
    if (!progress) return res.status(404).json({ error: "Nie znaleziono postaci." });
    res.json(progress);
  });
}
