import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { curriculum } from "../client/src/data/curriculum";
import {
  canUseSkill, clearArena, equip, isUnlocked, loadArena, maxHearts, newArena, rewards,
  saveArena, setDraft, startFight, submitCode, useSkill, type ArenaState,
} from "../client/src/lib/arena";

const ids = curriculum.map(c => c.id);
const [first, second] = ids;

function win(state: ArenaState, id: string) {
  return submitCode(submitCode(startFight(state, id), id, true), id, true);
}

function beat(count: number) {
  return ids.slice(0, count).reduce(win, newArena());
}

function storage(t: TestContext) {
  const values = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const mock = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: mock });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  });
  return { values, mock };
}

test("arena: two solved phases unlock exactly one guardian reward, replays grant no duplicates", () => {
  assert.deepEqual(rewards.map(r => r.bossId), ids);
  assert.equal(new Set(rewards.map(r => r.id)).size, ids.length);
  const empty = newArena();
  assert.equal(isUnlocked(empty, first), true);
  assert.equal(isUnlocked(empty, second), false);
  assert.equal(startFight(empty, second), empty);
  assert.equal(startFight(empty, "unknown"), empty);
  assert.equal(equip(empty, "heart"), empty);
  assert.equal(submitCode(empty, first, true), empty);
  let state = empty;
  for (const [i, id] of ids.entries()) {
    const started = startFight(state, id);
    const half = submitCode(started, id, true);
    assert.equal(started.fights[id].phase, 0);
    assert.equal(half.fights[id].phase, 1);
    assert.equal(half.fights[id].status, "playing");
    assert.deepEqual(half.won, ids.slice(0, i));
    if (ids[i + 1]) assert.equal(isUnlocked(half, ids[i + 1]), false);
    state = submitCode(half, id, true);
    assert.equal(state.fights[id].status, "won");
    assert.deepEqual(state.won, ids.slice(0, i + 1));
    assert.equal(submitCode(state, id, false), state);
    assert.deepEqual(win(state, id).won, state.won);
  }
  assert.deepEqual(empty, newArena());
});

test("arena: defeat freezes the encounter and retry resets the fight, retaining separate drafts", () => {
  let state = startFight(newArena(), first);
  assert.equal(state.fights[first].hp, 3);
  assert.equal(useSkill(state, first, "shield"), state);
  assert.equal(setDraft(state, first, 1, "wrong phase"), state);
  assert.equal(setDraft(state, first, 0, "x".repeat(8193)), state);
  state = setDraft(state, first, 0, "print('żółw')");
  state = submitCode(state, first, false);
  state = submitCode(state, first, true);
  assert.equal(state.fights[first].hp, 2);
  assert.equal(setDraft(state, first, 0, "stale"), state);
  state = setDraft(state, first, 1, "");
  state = submitCode(submitCode(state, first, false), first, false);
  assert.equal(state.fights[first].hp, 0);
  assert.equal(state.fights[first].status, "lost");
  assert.equal(submitCode(state, first, true), state);
  assert.equal(isUnlocked(state, second), false);
  const retry = startFight(state, first);
  assert.equal(retry.fights[first].phase, 0);
  assert.equal(retry.fights[first].hp, 3);
  assert.deepEqual(retry.drafts[first], ["print('żółw')", ""]);
  const other = setDraft(startFight(win(retry, first), second), second, 0, "new");
  assert.deepEqual(other.drafts[first], retry.drafts[first]);
  assert.deepEqual(other.drafts[second], ["new", null]);
});

test("arena: a single trinket is fixed at start, healing is capped and the crown renews its shield", () => {
  const all = beat(6);
  let state = startFight(equip(all, "heart"), first);
  assert.equal(state.fights[first].hp, 4);
  state = equip(state, "spring");
  assert.equal(state.fights[first].trinket, "heart");
  state = startFight(state, first);
  assert.equal(state.fights[first].hp, 3);
  assert.equal(submitCode(submitCode(state, first, false), first, true).fights[first].hp, 3);
  state = submitCode(submitCode(state, first, false), first, false);
  assert.equal(state.fights[first].hp, 1);
  assert.equal(submitCode(state, first, true).fights[first].hp, 3);
  for (const trinket of ["ward", "crown"] as const) {
    const guarded = startFight(equip(all, trinket), first);
    assert.equal(canUseSkill(guarded, first, "shield"), false);
    const used = submitCode(guarded, first, false);
    assert.equal(used.fights[first].shield, false);
    assert.equal(used.fights[first].hp, maxHearts(trinket));
    assert.equal(submitCode(used, first, true).fights[first].shield, trinket === "crown");
  }
  assert.equal(startFight(equip(state, null), first).fights[first].trinket, null);
});

test("arena: skills are manual, require an effect, and can be used once per encounter across phases", () => {
  let state = startFight(beat(4), first);
  assert.equal(useSkill(state, first, "heal"), state);
  state = submitCode(state, first, false);
  assert.equal(canUseSkill(state, first, "heal"), true);
  state = useSkill(state, first, "heal");
  assert.equal(state.fights[first].hp, 3);
  state = useSkill(state, first, "shield");
  assert.equal(state.fights[first].phase, 0);
  state = submitCode(state, first, true);
  assert.equal(state.fights[first].shield, true);
  state = submitCode(state, first, false);
  assert.equal(state.fights[first].hp, 3);
  state = submitCode(state, first, false);
  assert.equal(state.fights[first].hp, 2);
  assert.equal(useSkill(state, first, "heal"), state);
  assert.equal(useSkill(state, first, "shield"), state);
  state = submitCode(submitCode(state, first, false), first, false);
  assert.equal(state.fights[first].status, "lost");
  assert.equal(isUnlocked(state, second), true);
  assert.equal(useSkill(state, first, "heal"), state);
  assert.equal(canUseSkill(startFight(state, first), first, "shield"), true);
});

test("arena: progress survives reload and clearing one player does not touch another or the campaign", t => {
  const { values } = storage(t);
  values.set("pyquest_native_v2", "campaign");
  const replay = startFight(equip(beat(5), "heart"), second);
  const a = setDraft(useSkill(replay, second, "shield"), second, 0, "print(42)");
  const b = beat(2);
  assert.equal(saveArena(1, a), true);
  assert.equal(saveArena(2, b), true);
  assert.deepEqual(loadArena(1), a);
  assert.deepEqual(loadArena(2), b);
  clearArena(1);
  assert.deepEqual(loadArena(1), newArena());
  assert.deepEqual(loadArena(2), b);
  assert.equal(values.get("pyquest_native_v2"), "campaign");
});

test("arena: invalid or unavailable storage cannot grant skills, rewards or impossible health", t => {
  const { values, mock } = storage(t);
  const valid = startFight(beat(1), second);
  assert.equal(saveArena(42, valid), true);
  const [key] = values.keys();
  for (const changes of [{ hp: 0 }, { hp: 3.5 }, { hp: 4 }, { phase: 2 }, { status: "won" },
    { trinket: "ward" }, { used: ["heal"] }, { shield: 1 }, { shield: true }]) {
    const invalid = { ...valid, fights: { ...valid.fights, [second]: { ...valid.fights[second], ...changes } } };
    values.set(key, JSON.stringify(invalid));
    assert.deepEqual(loadArena(42), newArena());
  }
  for (const raw of ["{", "null", "[]", JSON.stringify({ ...valid, won: [second] }),
    JSON.stringify({ ...valid, equipped: "crown" }), JSON.stringify({ ...valid, drafts: { [second]: [42, null] } })]) {
    values.set(key, raw);
    assert.deepEqual(loadArena(42), newArena());
  }
  mock.getItem = mock.setItem = mock.removeItem = () => { throw new Error("storage disabled"); };
  assert.deepEqual(loadArena(42), newArena());
  assert.equal(saveArena(42, valid), false);
  assert.doesNotThrow(() => clearArena(42));
});
