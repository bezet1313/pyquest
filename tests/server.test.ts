import assert from "node:assert/strict";
import { after, test } from "node:test";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { eq, sql } from "drizzle-orm";
import express from "express";
import { lessonAttempts, lessonProgress, players } from "../shared/schema";
import { levelFor, type Answer } from "../shared/game";

// Storage connects on import. Do not touch the developer's data.db.
process.env.PYQUEST_DB_PATH = ":memory:";
const { db, storage } = await import("../server/storage");
const { registerRoutes } = await import("../server/routes");
const app = express();
app.use(express.json());
const server = createServer(app);
registerRoutes(server, app);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
assert(address && typeof address !== "string");
const base = "http://127.0.0.1:" + address.port + "/api";
after(() => {
  server.close();
  db.$client.close();
});

async function request(path: string, method = "GET", data?: unknown, expected = 200) {
  const response = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  assert.equal(response.status, expected, JSON.stringify(result));
  return result;
}

const newPlayer = () => request("/players", "POST", { name: "Tester", avatar: "🧙" });
const perfect = ["b", "print", { stdout: "Ala\n", failed: false }];
function attempt(playerId: number, answers: Answer[] = perfect, lessonId = "hello-world") {
  return { playerId, lessonId, attemptId: randomUUID(), answers };
}

test("server scores answers, deduplicates retries, pays only improvements and counts a lesson once a day", async () => {
  const { id } = await newPlayer();
  const first = attempt(id, ["a", "print", "print('Ala')"]);
  const receipt = await request("/progress", "POST", first);
  assert.deepEqual(receipt, {
    awardedXp: 35, totalXp: 35, level: 1, streak: 1, dailyCount: 1, completed: true, score: 67,
  });
  assert.deepEqual(await request("/progress", "POST", first), receipt);
  await request("/progress", "POST", { ...first, answers: perfect }, 409);

  const best = await request("/progress", "POST", attempt(id));
  assert.equal(best.awardedXp, 21);
  assert.equal(best.totalXp, 56);
  assert.equal((await request("/progress", "POST", attempt(id))).awardedXp, 0);
  assert.deepEqual(await request("/progress", "POST", first), receipt);

  const failed = await request("/progress", "POST", attempt(id, ["b", "print", "# print("]));
  assert.equal(failed.completed, false);
  assert.equal(failed.awardedXp, 0);
  const [summary] = await request("/progress/" + id);
  assert.equal(summary.score, 100);
  assert.equal(summary.completed, true);
  assert.equal(summary.attempts, 4);

  const next = await request("/progress", "POST", attempt(id, ["c", "=", "b"], "variables"));
  assert.equal(next.dailyCount, 2);
  assert.equal(next.streak, 1);
  const profile = await request("/players/" + id);
  assert.equal(profile.dailyCount, 2);
  assert.equal(profile.totalXp, next.totalXp);
  assert.equal(profile.level, levelFor(next.totalXp));
  assert.deepEqual(JSON.parse(profile.completedLessons), ["hello-world", "variables"]);
});

test("the API accepts only bounded code results and respects execution failure", async () => {
  const { id } = await newPlayer();
  const output = { stdout: "Ala\n", failed: false };
  for (const answers of [
    [output, "print", output], ["b", output, output],
    ["b", "print", { ...output, code: "x" }], ["b", "print", { stdout: "Ala" }],
    ["b", "print", { ...output, failed: "false" }],
    ["b", "print", { ...output, stdout: "🐍".repeat(2048) + "!" }],
  ]) {
    await request("/progress", "POST", { ...attempt(id), answers }, 400);
  }
  assert.deepEqual(await request("/progress/" + id), []);
  const failed = attempt(id, ["b", "print", { ...output, failed: true }]);
  const receipt = await request("/progress", "POST", failed);
  assert.equal(receipt.completed, false);
  assert.equal(receipt.awardedXp, 0);
  await request("/progress", "POST", { ...failed, answers: perfect }, 409);
  const passed = await request("/progress", "POST", attempt(id));
  assert.equal(passed.awardedXp, 56);
});

test("incomplete or invalid requests cannot award XP, failed attempts are recorded", async () => {
  const { id } = await newPlayer();
  await request("/players", "POST", { name: "Tester", totalXp: 100 }, 400);
  await request("/players/" + id, "PATCH", { totalXp: 100 }, 400);
  await request("/progress", "POST", { ...attempt(id), score: 100 }, 400);
  await request("/progress", "POST", attempt(id, ["b"]), 400);
  await request("/progress", "POST", attempt(id, perfect, "unknown"), 400);
  await request("/progress", "POST", attempt(999999), 404);
  assert.deepEqual(await request("/progress/" + id), []);

  const result = await request("/progress", "POST", attempt(id, ["a", "a"], "scope"));
  assert.equal(result.completed, false);
  assert.equal(result.score, 0);
  assert.equal(result.streak, 0);
  assert.equal(result.dailyCount, 0);
  assert.equal(result.totalXp, 0);
  const [summary] = await request("/progress/" + id);
  assert.equal(summary.attempts, 1);
  assert.equal(summary.completed, false);
  assert.equal(summary.completedAt, null);
  assert.equal((await request("/players/" + id)).completedLessons, "[]");
});

test("a failed history write rolls back player XP and lesson summary", async () => {
  const { id } = await newPlayer();
  const first = attempt(id);
  db.run(sql`CREATE TRIGGER reject_receipt BEFORE INSERT ON lesson_attempts
             BEGIN SELECT RAISE(FAIL, 'test failure'); END`);
  try {
    assert.throws(() => storage.submitAttempt(first), /test failure/);
  } finally {
    db.run(sql`DROP TRIGGER reject_receipt`);
  }
  assert.equal(storage.getPlayer(id)?.totalXp, 0);
  assert.deepEqual(storage.getPlayerProgress(id), []);
  assert.equal((await request("/progress", "POST", first)).awardedXp, 56);
});

test("reset clears progress, receipts, streak and day for this player only", async () => {
  const { id } = await newPlayer();
  const other = await newPlayer();
  await request("/progress", "POST", attempt(id));
  await request("/progress", "POST", attempt(other.id));
  const reset = await request("/players/" + id, "PATCH", { reset: true });
  assert.equal(reset.totalXp, 0);
  assert.equal(reset.level, 1);
  assert.equal(reset.streak, 0);
  assert.equal(reset.dailyCount, 0);
  assert.equal(reset.lastActiveDate, null);
  assert.equal(reset.completedLessons, "[]");
  assert.deepEqual(await request("/progress/" + id), []);
  assert.equal(db.select().from(lessonAttempts).where(eq(lessonAttempts.playerId, id)).all().length, 0);
  assert.equal((await request("/players/" + other.id)).totalXp, 56);
  assert.equal((await request("/progress/" + other.id)).length, 1);
});

test("legacy profiles keep XP and receive at most the difference from an existing score", async () => {
  for (const withSummary of [true, false]) {
    const { id } = await newPlayer();
    db.update(players).set({
      completedLessons: '["hello-world"]', level: 1, totalXp: 150,
    }).where(eq(players.id, id)).run();
    if (withSummary) {
      db.insert(lessonProgress).values({
        playerId: id, chapterId: "basics", lessonId: "hello-world",
        completed: true, attempts: 1, score: 100,
      }).run();
    }
    const profile = await request("/players/" + id);
    assert.equal(profile.level, levelFor(150));
    const board = await request("/players");
    const entry = board.find((p: { id: number }) => p.id === id);
    assert.equal(entry.level, profile.level);
    assert.ok(!("lastActiveDate" in entry));
    const result = await request("/progress", "POST", attempt(id));
    assert.equal(result.awardedXp, withSummary ? 6 : 0);
    assert.equal(result.totalXp, withSummary ? 156 : 150);
    assert.equal((await request("/progress", "POST", attempt(id))).awardedXp, 0);
  }
});

test("pre-upgrade reset ignores the stale completion and its old XP baseline", async () => {
  const { id } = await newPlayer();
  db.insert(lessonProgress).values({
    playerId: id, chapterId: "basics", lessonId: "hello-world",
    completed: true, attempts: 7, score: 100,
  }).run();
  assert.deepEqual(await request("/progress/" + id), []);
  const next = await request("/progress", "POST", attempt(id, ["a", "print", "print('Ala')"]));
  assert.equal(next.awardedXp, 35);
  const rows = await request("/progress/" + id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].attempts, 1);
  assert.equal(rows[0].score, 67);
});
