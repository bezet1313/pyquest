import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { api } from "../client/src/lib/api";
import { levelFor, type Attempt } from "../shared/game";

function setup(t: TestContext) {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  for (const [key, value] of Object.entries({ window: { __NATIVE__: true }, localStorage: storage })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  return storage;
}

function attempt(playerId: number, answers: string[] = ["b", "print", "print ('Ala')"]): Attempt {
  return { attemptId: crypto.randomUUID(), playerId, lessonId: "hello-world", answers };
}

test("native: credit only improvements, preserve the best pass and isolate profile resets", async (t) => {
  setup(t);
  const a = await api.createPlayer({ name: "A", avatar: "🐍" });
  const b = await api.createPlayer({ name: "B", avatar: "🐍" });
  assert.notEqual(a.id, b.id);
  const partial = attempt(a.id, ["a", "print", "print('Ala')"]);
  const first = await api.saveProgress(partial);
  assert.equal(first.awardedXp, 35);
  assert.equal(first.streak, 1);
  assert.equal((await api.getPlayer(b.id)).dailyCount, 0);
  const full = attempt(a.id);
  const best = await api.saveProgress(full);
  assert.equal(best.awardedXp, 21);
  assert.equal(best.dailyCount, 1);
  assert.deepEqual(await api.saveProgress(full), best);
  await assert.rejects(api.saveProgress({ ...full, answers: partial.answers }), /409/);
  const failure = await api.saveProgress(attempt(a.id, ["b", "print", "# print("]));
  assert.equal(failure.completed, false);
  assert.equal(failure.awardedXp, 0);
  assert.equal(failure.totalXp, 56);
  const [record] = await api.getProgress(a.id);
  assert.equal(record.score, 100);
  assert.equal(record.attempts, 3);
  assert.equal(record.completed, true);

  await api.saveProgress(attempt(b.id));
  const reset = await api.resetPlayer(a.id);
  assert.equal(reset.totalXp, 0);
  assert.equal(reset.dailyCount, 0);
  assert.equal(reset.streak, 0);
  assert.deepEqual(await api.getProgress(a.id), []);
  assert.equal((await api.getPlayer(b.id)).totalXp, 56);
  assert.equal((await api.getProgress(b.id)).length, 1);
  await assert.rejects(api.getPlayer(-1), /404/);
});

test("native: a failed write cannot leave a partial reward or increment the daily count", async (t) => {
  const storage = setup(t);
  const a = await api.createPlayer({ name: "A", avatar: "🐍" });
  const submitted = attempt(a.id);
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Quota exceeded"); };
  await assert.rejects(api.saveProgress(submitted), /Quota/);
  storage.setItem = write;
  assert.deepEqual(await api.getPlayer(a.id), a);
  assert.deepEqual(await api.getProgress(a.id), []);
  assert.equal((await api.saveProgress(submitted)).awardedXp, 56);
  assert.equal((await api.getProgress(a.id))[0].attempts, 1);
});

test("native: migrate old saves, including legacy resets, without duplicate XP", async (t) => {
  const storage = setup(t);
  const player = {
    id: 1, name: "Mag", avatar: "🧙", totalXp: 100, level: 1, streak: 0,
    lastActiveDate: null, completedLessons: '["hello-world","variables"]', createdAt: "2025-01-01",
  };
  const entry = {
    id: 1, playerId: 1, lessonId: "hello-world", chapterId: "basics", score: 100,
    maxScore: 100, attempts: 1, completed: true, completedAt: "2025-01-01",
  };
  storage.setItem("pyquest_player", JSON.stringify([
    player, { ...player, id: 2, totalXp: 0, completedLessons: "[]" },
  ]));
  storage.setItem("pyquest_progress", JSON.stringify([entry, { ...entry, playerId: 2, id: 2 }]));
  assert.equal((await api.getPlayer(1)).level, levelFor(100));
  const [leader] = await api.getAllPlayers();
  assert.equal(leader.level, levelFor(100));
  assert.equal("lastActiveDate" in leader, false);
  const first = await api.saveProgress(attempt(1));
  assert.equal(first.awardedXp, 6);
  assert.equal(first.totalXp, 106);
  assert.deepEqual(await api.getProgress(2), []);
  assert.equal((await api.saveProgress(attempt(2))).awardedXp, 56);
});

test("native: count distinct successes and handle the Warsaw day boundary", async (t) => {
  setup(t);
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-07-14T21:59:59Z") });
  const a = await api.createPlayer({ name: "A", avatar: "🐍" });
  const first = attempt(a.id);
  const started = await api.saveProgress(first);
  assert.equal(started.dailyCount, 1);
  const second = await api.saveProgress({
    ...attempt(a.id, ["c", "=", "b"]), lessonId: "variables",
  });
  assert.equal(second.dailyCount, 2);
  assert.equal(second.streak, 1);
  t.mock.timers.tick(1000);
  assert.equal((await api.getPlayer(a.id)).dailyCount, 0);
  assert.deepEqual(await api.saveProgress(first), started);
  assert.equal((await api.getPlayer(a.id)).dailyCount, 0);
  const repeated = await api.saveProgress(attempt(a.id));
  assert.equal(repeated.awardedXp, 0);
  assert.equal(repeated.streak, 2);
  assert.equal(repeated.dailyCount, 1);
  t.mock.timers.tick(48 * 60 * 60 * 1000);
  assert.equal((await api.getPlayer(a.id)).streak, 0);
  assert.equal((await api.saveProgress(attempt(a.id))).streak, 1);
});
