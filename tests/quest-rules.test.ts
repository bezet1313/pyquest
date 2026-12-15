import assert from "node:assert/strict";
import { test } from "node:test";
import {
  awardXP, camcheePhase, cooldown, equip, fight, isReady, items, learn, newHero, potionHeal, skills, spawnFoe,
  stats, usePotion, xpNeeded, type CombatAction, type Hero,
} from "../client/src/quest/rules";

test("quest: one equipped item per slot, no stacking, free healing or phantom gear", () => {
  const h = newHero();
  const base = stats(h);
  for (const id of ["unknown", "crown", "spark"]) equip(h, id);
  assert.deepEqual(h, newHero());
  equip(h, "robe");
  equip(h, "robe");
  assert.equal(stats(h).defense, base.defense + 2);
  h.inventory.push("mail", "prism", "amber");
  for (const id of ["mail", "prism", "amber"]) equip(h, id);
  assert.deepEqual(h.equipment, { focus: "prism", armor: "mail", charm: "amber" });
  assert.equal(stats(h).maxHp, base.maxHp + 8);
  assert.equal(stats(h).defense, base.defense + 3);
  assert.equal(stats(h).attack, base.attack + 4);
  assert.equal(h.hp, base.maxHp);
  h.hp = stats(h).maxHp;
  equip(h, "robe");
  assert.equal(h.hp, base.maxHp);
  assert.equal(new Set(items.map(i => i.id)).size, items.length);
});

test("quest: XP carries over, every level grants a point, resets health and scales foes up to 50", () => {
  const h = newHero();
  h.hp = 5;
  const log = awardXP(h, xpNeeded(1) + xpNeeded(2) + 1);
  assert.equal(log[0], "+141 XP.");
  assert.deepEqual([h.level, h.xp, h.hp, h.points], [3, 1, stats(h).maxHp, 3]);
  awardXP(h, 1_000_000);
  awardXP(h, -1);
  assert.deepEqual(awardXP(h, 25), []);
  assert.deepEqual([h.level, h.xp, h.points], [50, 0, 50]);
  for (const id of ["slime", "shade", "golem", "guardian", "camchee"] as const) {
    for (let level = 1; level < 50; level++) {
      const current = spawnFoe(id, level);
      const next = spawnFoe(id, level + 1);
      assert.ok(next.attack > current.attack && next.maxHp > current.maxHp);
    }
  }
});

test("quest: branches require previous skills and one point each, with no double spend", () => {
  assert.equal(new Set(skills.map(s => s.id)).size, skills.length);
  assert.equal(new Set(skills.map(s => s.path)).size, 4);
  const h = newHero();
  learn(h, "missing");
  learn(h, "aegis");
  assert.deepEqual(h, newHero());
  learn(h, "insight");
  learn(h, "riposte");
  assert.deepEqual(h.skills, ["insight"]);
  assert.equal(h.points, 0);
  awardXP(h, xpNeeded(1));
  learn(h, "insight");
  assert.equal(h.points, 1);
  learn(h, "riposte");
  assert.equal(h.points, 0);
  assert.deepEqual(h.skills, ["insight", "riposte"]);
});

test("quest: insight pauses ineffective attacks and failed counters, spending only its cooldown", () => {
  const h = newHero();
  const f = spawnFoe("golem", 1);
  assert.equal(isReady(h, "insight"), false);
  learn(h, "insight");
  assert.equal(isReady(h, "insight"), true);
  h.cooldowns = { armor: 1 };
  const original = structuredClone({ h, f });
  const bad: CombatAction[] = [
    { kind: "attack", dtype: "int" },
    { kind: "counter", dtype: "str", dodge: "left" },
    { kind: "counter", dtype: "str" },
  ];
  for (const a of bad) {
    const hero = structuredClone(h);
    assert.ok(fight(hero, f, a).warning);
    assert.deepEqual(hero, { ...original.h, cooldowns: { armor: 1, insight: 2 } });
    assert.deepEqual(f, original.f);
  }
  assert.ok(fight(h, f, bad[0]).warning);
  assert.equal(fight(h, f, bad[0], true).warning, undefined);
  assert.equal(cooldown(h, "insight"), 1);
  assert.equal(cooldown(h, "armor"), 0);
  assert.equal(f.turn, 2);
  assert.equal(f.hp, f.maxHp);
  assert.ok(h.hp < original.h.hp);

  const untrained = newHero();
  const foe = spawnFoe("golem", 1);
  assert.equal(fight(untrained, foe, bad[0]).warning, undefined);
  assert.equal(untrained.hp, h.hp);
  assert.equal(foe.hp, f.maxHp);
  assert.equal(fight(h, f, bad[0]).warning, undefined);
  assert.equal(f.turn, 3);
  assert.ok(isReady(h, "insight"));
  assert.ok(fight(h, f, bad[0]).warning);
  assert.equal(f.turn, 3);
});

test("quest: counter depends on both incoming direction and runtime type", () => {
  const h = newHero();
  const f = spawnFoe("golem", 1);
  assert.equal(f.direction, "up");
  fight(h, f, { kind: "counter", dtype: "str", dodge: "back" });
  assert.equal(f.direction, "side");
  assert.ok(f.hp > 0 && f.hp < f.maxHp);
  fight(h, f, { kind: "counter", dtype: "str", dodge: "left" });
  assert.equal(f.hp, 0);
  assert.equal(h.hp, stats(h).maxHp);
  const next = spawnFoe("golem", 1);
  fight(h, next, { kind: "counter", dtype: "str", dodge: "left" });
  assert.equal(next.hp, next.maxHp);
  assert.ok(h.hp < stats(h).maxHp);
});

test("quest: four typed seals cannot be brute-forced or skipped, all levels stay winnable", () => {
  const beginner = newHero();
  const guardian = spawnFoe("guardian", 1);
  fight(beginner, guardian, { kind: "attack", dtype: "bool" });
  assert.equal(guardian.hp, guardian.maxHp);
  assert.equal(guardian.weak, "int");
  assert.ok(beginner.hp < stats(beginner).maxHp);

  for (let level = 1; level <= 50; level++) {
    for (const equipped of [false, true]) {
      const h = newHero();
      if (equipped) {
        h.inventory = items.map(i => i.id);
        for (const id of ["crown", "crystal", "mail"]) equip(h, id);
        h.skills = skills.map(s => s.id);
      }
      h.level = level;
      h.hp = stats(h).maxHp;
      const f = spawnFoe("guardian", level);
      for (const dtype of ["int", "str", "float", "bool"]) {
        assert.ok(f.hp > 0);
        assert.equal(f.weak, dtype);
        assert.notEqual(f.weak, f.resist);
        if (isReady(h, "insight")) {
          const before = structuredClone({ h, f });
          assert.ok(fight(h, f, { kind: "attack", dtype: f.resist }).warning);
          before.h.cooldowns = { ...before.h.cooldowns, insight: 2 };
          assert.deepEqual({ h, f }, before);
        }
        fight(h, f, { kind: "attack", dtype });
        assert.ok(h.hp > 0);
      }
      assert.equal(f.hp, 0);
      const after = structuredClone({ h, f });
      fight(h, f, { kind: "attack", dtype: "int" });
      assert.deepEqual({ h, f }, after);
    }
  }
});

test("quest: a potion costs one enemy turn only if it can heal, defense cuts damage", () => {
  const h = newHero();
  const f = spawnFoe("golem", 1);
  const initial = h.hp;
  fight(h, f, { kind: "potion" });
  assert.deepEqual(h, newHero());
  assert.equal(f.turn, 1);
  fight(h, f, { kind: "defend" });
  assert.ok(h.hp > initial - (f.attack - stats(h).defense));
  h.hp = 1;
  fight(h, f, { kind: "potion" });
  assert.equal(h.hp, 1 + potionHeal(h) - (f.attack - stats(h).defense));
  assert.equal(h.potions, 2);
  assert.equal(f.turn, 3);
  usePotion(h);
  usePotion(h);
  assert.equal(h.hp, initial);
  h.hp = 1;
  fight(h, f, { kind: "potion" });
  assert.equal(h.hp, 1);
  assert.equal(f.turn, 3);
  fight(h, f, { kind: "attack", dtype: "int" });
  assert.equal(h.hp, 0);
});

test("quest: Camchee requires str, then bool and float counters with the right dodge at every level", () => {
  for (let level = 1; level <= 50; level++) {
    const h = newHero();
    h.level = level;
    h.hp = stats(h).maxHp;
    const boss = spawnFoe("camchee", level);
    const stages: CombatAction[] = [
      { kind: "attack", dtype: "str" },
      { kind: "counter", dtype: "bool", dodge: "left" },
      { kind: "counter", dtype: "float", dodge: "back" },
    ];
    for (const [i, action] of stages.entries()) {
      assert.equal(camcheePhase(boss), i + 1);
      assert.equal(boss.weak, action.dtype);
      assert.notEqual(boss.resist, boss.weak);
      const bad: CombatAction[] = [{ ...action, dtype: "int" }, { ...action, dtype: boss.resist }];
      if (i > 0) {
        bad.push({ kind: "attack", dtype: action.dtype });
        bad.push({ ...action, dodge: action.dodge === "left" ? "back" : "left" });
      }
      for (const miss of bad) {
        const copy = structuredClone(boss);
        const hero = structuredClone(h);
        learn(hero, "insight");
        assert.ok(fight(hero, copy, miss).warning);
        assert.deepEqual(copy, boss);
        assert.equal(hero.hp, h.hp);
        fight(hero, copy, miss, true);
        assert.equal(copy.hp, boss.hp);
        assert.equal(camcheePhase(copy), i + 1);
        assert.equal(copy.turn, boss.turn + 1);
        assert.ok(hero.hp < h.hp);
      }
      const before = h.hp;
      fight(h, boss, action);
      assert.equal(boss.hp, (2 - i) * (boss.maxHp / 3));
      assert.ok(h.hp > 0);
      if (i > 0) assert.equal(h.hp, before);
    }
    assert.equal(boss.hp, 0);
    assert.equal(camcheePhase(boss), 3);
  }
});

test("quest: the heart is unique victory gear, Camchee phases survive delays and reloads", () => {
  const h = newHero();
  h.skills = skills.map(s => s.id);
  const base = stats(h);
  h.inventory.push("heart");
  equip(h, "heart");
  assert.equal(h.equipment.charm, "heart");
  assert.equal(items.find(i => i.id === "heart")?.price, 0);
  assert.equal(stats(h).maxHp, base.maxHp + 12);
  assert.equal(stats(h).attack, base.attack + 4);
  assert.equal(stats(h).resistance, base.resistance + 3);
  const f = spawnFoe("camchee", 1);
  fight(h, f, { kind: "counter", dodge: "back", dtype: "str" });
  assert.equal(f.hp, 60);
  assert.ok(isReady(h, "might") && isReady(h, "riposte"));
  fight(h, f, { kind: "defend" });
  const saved = JSON.parse(JSON.stringify(f));
  assert.equal(camcheePhase(saved), 2);
  fight(h, saved, { kind: "counter", dodge: "back", dtype: "bool" });
  assert.equal(camcheePhase(saved), 3);
});

test("quest: all four paths have measurable effects in combat", () => {
  function trained(...ids: string[]): Hero {
    const h = newHero();
    h.points = ids.length;
    ids.forEach(id => learn(h, id));
    assert.deepEqual(h.skills, ids);
    h.hp = 12;
    return h;
  }
  const golem = () => spawnFoe("golem", 10);
  const guard = trained("insight", "riposte", "aegis");
  const enemy = golem();
  fight(guard, enemy, { kind: "defend" });
  assert.equal(guard.hp, 16);
  fight(guard, enemy, { kind: "counter", dtype: "bool", dodge: "left" });
  assert.equal(enemy.maxHp - enemy.hp, 8 + 1 + 2 + 4);
  assert.deepEqual(guard.cooldowns, { aegis: 2, riposte: 1 });
  const warrior = trained("might", "fury", "execute");
  const wounded = golem();
  wounded.hp = 30;
  fight(warrior, wounded, { kind: "attack", dtype: "bool" });
  assert.equal(30 - wounded.hp, 8 + 1 + 2 + 5 + 6);
  assert.deepEqual(warrior.cooldowns, { might: 1, fury: 2, execute: 2 });
  const mage = trained("focus", "resonance", "surge");
  const third = golem();
  third.turn = 3;
  fight(mage, third, { kind: "counter", dtype: "str", dodge: "back" });
  assert.equal(mage.hp, 15);
  assert.equal(third.maxHp - third.hp, 2 * (8 + 2) + 2 + 1 + 8);
  assert.deepEqual(mage.cooldowns, { focus: 1, resonance: 2, surge: 3 });
  const engineer = trained("alchemy", "armor", "recharge");
  assert.equal(stats(engineer).defense, 3);
  assert.equal(stats(engineer).resistance, 1);
  assert.equal(potionHeal(engineer), potionHeal(newHero()) + 10);
  fight(engineer, golem(), { kind: "potion" });
  assert.equal(engineer.hp, stats(engineer).maxHp);
  assert.deepEqual(engineer.cooldowns, { alchemy: 2, recharge: 3 });
});

test("quest: cooldowns tick only on committed turns and stat bonuses recover across encounters", () => {
  const h = newHero();
  h.skills = ["armor", "might", "focus"];
  const ready = stats(h);
  const f = spawnFoe("golem", 1);
  fight(h, f, { kind: "attack", dtype: "bool" });
  assert.deepEqual(h.cooldowns, { armor: 1, might: 1, focus: 1 });
  assert.equal(stats(h).attack, ready.attack - 2);
  assert.equal(stats(h).intelligence, ready.intelligence - 3);
  assert.equal(stats(h).defense, ready.defense - 2);
  assert.equal(stats(h).resistance, ready.resistance - 1);
  equip(h, "robe");
  h.potions = 0;
  const next = spawnFoe("golem", 1);
  fight(h, next, { kind: "potion" });
  assert.equal(next.turn, 1);
  assert.equal(isReady(h, "might"), false);
  fight(h, next, { kind: "attack", dtype: "bool" });
  assert.equal(next.maxHp - next.hp, 9);
  assert.equal(stats(h).attack, ready.attack);
  assert.equal(stats(h).defense, ready.defense + 2);
  assert.equal(stats(h).intelligence, ready.intelligence);
  assert.equal(stats(h).resistance, ready.resistance);
});

test("quest: overkill, misses and small heals never spend unused cooldowns", () => {
  const h = newHero();
  h.skills = ["might", "focus", "resonance", "alchemy", "riposte", "surge"];
  const f = spawnFoe("slime", 1);
  fight(h, f, { kind: "attack", dtype: "str" });
  usePotion(h);
  fight(h, f, { kind: "counter", dodge: "left", dtype: "int" });
  assert.equal(f.hp, 0);
  assert.equal(h.cooldowns, undefined);
  h.hp = 1;
  usePotion(h);
  assert.equal(cooldown(h, "alchemy"), 2);
  assert.equal(potionHeal(h), potionHeal(newHero()));
  h.hp = 1;
  usePotion(h);
  assert.equal(cooldown(h, "alchemy"), 2);
});
