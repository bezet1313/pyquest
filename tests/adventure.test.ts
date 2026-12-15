import assert from "node:assert/strict";
import { test } from "node:test";
import { play, startAdventure, type Adventure, type Command } from "../client/src/quest/adventure";
import { stats } from "../client/src/quest/rules";

// Use the same one-step commands and runtime type names as commands.py.
function cmd(op: string, ...args: string[]): Command {
  return { op, args };
}

function walk(direction: string, count = 1): Command[] {
  return Array.from({ length: count }, () => cmd("move", direction));
}

function run(s: Adventure, ...commands: Command[]) {
  return play(s, commands).state;
}

function position(s: Adventure, zone: Adventure["zone"], x: number, y: number) {
  assert.deepEqual([s.zone, s.x, s.y], [zone, x, y]);
}

function enterKeep(s = startAdventure()) {
  return run(s, ...walk("north", 5), cmd("enter"));
}

function encounterGolem(s = startAdventure()) {
  return run(enterKeep(s), ...walk("north", 4));
}

function counter(s: Adventure, type: string) {
  assert.ok(s.enemy);
  return run(s, cmd("dodge", s.enemy.direction === "up" ? "back" : "left"), cmd("counterattack", type));
}

function beatGolem() {
  const won = counter(counter(encounterGolem(), "str"), "str");
  assert.equal(won.enemy, null);
  assert.ok(won.removed.includes("guard"));
  return won;
}

test("adventure: walls and transitions stop the command queue at the last legal tile", () => {
  const start = startAdventure();
  const blocked = play(start, [...walk("north", 6), cmd("enter")]);
  assert.deepEqual(blocked.path.map(step => step.y), [7, 6, 5, 4, 3]);
  position(blocked.state, "valley", 8, 3);
  assert.deepEqual(start, startAdventure());
  const inside = run(blocked.state, cmd("enter"), ...walk("north", 4));
  position(inside, "keep", 8, 9);
  assert.equal(inside.enemy, null);
  const outside = run(inside, cmd("enter"), ...walk("south", 5));
  position(outside, "valley", 8, 3);
  assert.equal(outside.facing, "south");
});

test("adventure: visible foes stop movement and fleeing preserves damage but resets the foe", () => {
  const hit = play(enterKeep(), [...walk("north", 7), cmd("attack", "str")]);
  assert.equal(hit.path.length, 4);
  position(hit.state, "keep", 8, 5);
  assert.equal(hit.state.enemy?.id, "golem");
  assert.equal(hit.state.enemy?.turn, 1);
  const wounded = run(hit.state, cmd("attack", "str"));
  assert.ok(wounded.hero.hp < hit.state.hero.hp);
  assert.ok(wounded.enemy!.hp < hit.state.enemy!.hp);
  const fled = run(wounded, cmd("flee"));
  position(fled, "keep", 8, 6);
  assert.equal(fled.enemy, null);
  assert.deepEqual(fled.hero, wounded.hero);
  assert.deepEqual(run(fled, ...walk("north")).enemy, hit.state.enemy);
  assert.equal(run(fled, cmd("rest")).hero.hp, wounded.hero.hp);
  const healed = run(fled, cmd("use_potion"));
  assert.equal(healed.hero.potions, fled.hero.potions - 1);
  assert.equal(healed.hero.hp, stats(healed.hero).maxHp);
});

test("adventure: tall grass can trigger a shade and grant repeatable XP", () => {
  const start = startAdventure();
  const route = [...walk("west", 2), ...walk("south"), ...walk("north")];
  const quiet = play(start, route, false, () => 0.99);
  assert.equal(quiet.state.enemy, null);
  assert.equal(quiet.path.length, 4);
  const ambush = play(start, route, false, () => 0);
  assert.equal(ambush.state.enemy?.id, "shade");
  position(ambush.state, "valley", 6, 9);
  const won = counter(ambush.state, "bool");
  assert.equal(won.hero.xp, 35);
  assert.deepEqual(won.removed, []);
  const again = play(won, [...walk("north"), ...walk("south")], false, () => 0);
  assert.equal(again.state.enemy?.id, "shade");
});

test("adventure: merchant enforces range, prices, unique equipment and available funds", () => {
  const start = startAdventure();
  assert.deepEqual(run(start, cmd("buy", "prism")), start);
  const shop = run(start, ...walk("east", 2));
  assert.deepEqual(run(shop, cmd("buy", "crown")), shop);
  const bought = run(shop, cmd("buy", "prism"), cmd("equip", "prism"));
  assert.equal(bought.hero.equipment.focus, "prism");
  assert.ok(stats(bought.hero).attack > stats(start.hero).attack);
  assert.equal(bought.hero.gold, start.hero.gold - 24);
  const spent = run(bought, cmd("buy", "potion"));
  assert.equal(spent.hero.gold, 0);
  assert.equal(spent.hero.potions, start.hero.potions + 1);
  assert.deepEqual(run(spent, cmd("buy", "potion"), cmd("buy", "mail")), spent);
  const rich = run(start, ...walk("west", 6), cmd("open_chest"), ...walk("east", 8), cmd("buy", "ring"));
  assert.equal(rich.hero.gold, 20);
  assert.deepEqual(run(rich, cmd("buy", "ring")), rich);
});

test("adventure: brewing and turning in Mira's errand grant one reward, then a slime triggers an upgrade", () => {
  const start = startAdventure();
  const quest = run(start, ...walk("west", 2), cmd("talk"));
  assert.equal(quest.errand, "active");
  assert.deepEqual(run(quest, cmd("craft", "potion"), cmd("collect")), quest);
  const gathered = run(quest, ...walk("east", 7), cmd("collect"), cmd("collect"));
  assert.equal(gathered.herbs, 2);
  assert.ok(gathered.removed.includes("herb"));
  const brewed = run(gathered, cmd("craft", "potion"), cmd("craft", "potion"), cmd("craft", "potion"));
  assert.equal(brewed.herbs, 0);
  assert.equal(brewed.hero.potions, start.hero.potions + 2);
  const done = run(brewed, ...walk("west", 7), cmd("talk"));
  assert.equal(done.errand, "done");
  assert.equal(done.hero.gold, start.hero.gold + 12);
  assert.equal(done.hero.xp, 25);
  assert.deepEqual(run(done, cmd("talk")), done);
  const slime = run(done, ...walk("east", 2), ...walk("north", 4), ...walk("east", 4));
  assert.equal(slime.enemy?.id, "slime");
  const won = run(slime, cmd("attack", "int"));
  assert.ok(won.removed.includes("wild"));
  assert.equal(won.hero.level, 2);
  assert.equal(won.hero.xp, 5);
  assert.equal(won.hero.points, start.hero.points + 1);
  assert.deepEqual(run(won, ...walk("west"), ...walk("east")).hero, won.hero);
});

test("adventure: chests pay once and the vault requires both the correct Python type and value", () => {
  const start = startAdventure();
  assert.deepEqual(run(start, cmd("open_chest")), start);
  const chest = run(start, ...walk("west", 7), cmd("open_chest"));
  assert.ok(chest.hero.inventory.includes("amber"));
  assert.equal(chest.hero.gold, start.hero.gold + 10);
  assert.deepEqual(run(chest, cmd("open_chest")), chest);
  const vault = run(beatGolem(), ...walk("east", 4));
  for (const args of [[], ["str", "7"], ["float", "7.0"], ["int", "8"]]) {
    assert.deepEqual(run(vault, cmd("open_chest", ...args)), vault);
  }
  const opened = run(vault, cmd("open_chest", "int", "7"));
  assert.ok(opened.removed.includes("vault"));
  assert.ok(opened.hero.inventory.includes("crystal"));
  assert.equal(opened.hero.gold, vault.hero.gold + 10);
  assert.deepEqual(run(opened, cmd("open_chest", "int", "7")), opened);
});

test("adventure: repeated defeat preserves recoverable gold and only the nearby cache pays it back", () => {
  function lose(s: Adventure) {
    let fight = encounterGolem(s);
    for (let i = 0; fight.enemy && i < 10; i++) fight = run(fight, cmd("attack", "int"));
    assert.equal(fight.enemy, null);
    position(fight, "valley", 8, 8);
    assert.equal(fight.hero.hp, stats(fight.hero).maxHp);
    return fight;
  }
  const start = startAdventure();
  const first = lose(start);
  assert.equal(first.hero.gold, 22);
  assert.deepEqual(first.drop, { zone: "keep", x: 8, y: 5, gold: 8 });
  const second = lose(first);
  assert.equal(second.hero.gold, 16);
  assert.equal(second.drop?.gold, 14);
  const sameCoords = run(second, ...walk("north", 3));
  assert.deepEqual(run(sameCoords, cmd("recover")), sameCoords);
  const entrance = enterKeep(second);
  assert.deepEqual(run(entrance, cmd("recover")), entrance);
  const recovered = run(entrance, ...walk("north", 3), cmd("recover"));
  assert.equal(recovered.drop, null);
  assert.deepEqual(recovered.hero, start.hero);
  assert.deepEqual(run(recovered, cmd("recover")), recovered);
});

test("adventure: insight is opt-in and confirmation spends exactly one turn after a free warning", () => {
  const resisted = [cmd("attack", "int")];
  const plain = encounterGolem();
  const hit = play(plain, resisted);
  assert.equal(hit.warning, undefined);
  assert.ok(hit.state.hero.hp < plain.hero.hp);
  const aware = run(plain, cmd("learn", "insight"));
  assert.equal(aware.hero.points, 0);
  const warned = play(aware, resisted);
  assert.ok(warned.warning);
  assert.deepEqual(warned.state, aware);
  const confirmed = play(warned.state, resisted, true);
  assert.equal(confirmed.warning, undefined);
  assert.equal(confirmed.state.enemy?.turn, aware.enemy!.turn + 1);
  assert.equal(confirmed.state.hero.hp, hit.state.hero.hp);
  assert.equal(confirmed.state.enemy?.hp, aware.enemy?.hp);
  const corrected = counter(warned.state, "str");
  assert.equal(corrected.hero.hp, aware.hero.hp);
  assert.ok(corrected.enemy!.hp < aware.enemy!.hp);
});

test("adventure: only dodge followed by counterattack may combine two combat actions", () => {
  const s = encounterGolem();
  const attack = cmd("attack", "str");
  const dodge = cmd("dodge", "back");
  const riposte = cmd("counterattack", "str");
  for (const invalid of [[attack, attack], [dodge], [riposte], [riposte, dodge], [dodge, attack], walk("south")]) {
    assert.deepEqual(run(s, ...invalid), s);
  }
  assert.equal(run(s, dodge, riposte).enemy?.turn, 2);
});

test("adventure: the keeper rejects a bypass, then yields a single crown for four correct types", () => {
  const detour = run(enterKeep(), ...walk("east"), ...walk("north", 6), ...walk("west"));
  position(detour, "keep", 8, 3);
  const barred = run(detour, ...walk("north"));
  assert.deepEqual(barred, detour);
  const won = beatGolem();
  assert.ok(won.hero.inventory.includes("mantle"));
  let boss = run(won, ...walk("north", 3));
  assert.equal(boss.enemy?.id, "guardian");
  assert.equal(boss.enemy?.level, won.hero.level);
  for (const type of ["int", "str", "float", "bool"]) {
    assert.equal(boss.enemy?.weak, type);
    boss = counter(boss, type);
  }
  assert.equal(boss.enemy, null);
  assert.ok(boss.removed.includes("keeper"));
  assert.ok(boss.hero.inventory.includes("crown"));
  assert.equal(boss.hero.gold, won.hero.gold + 40);
  assert.equal(boss.hero.level, 3);
  const revisit = run(boss, ...walk("south", 7), cmd("enter"));
  const cleared = run(run(revisit, cmd("enter")), ...walk("north", 7));
  position(cleared, "keep", 8, 2);
  assert.equal(cleared.enemy, null);
  assert.deepEqual(cleared.hero, boss.hero);
});

test("adventure: malformed action sequences cannot grant items or move the player", () => {
  const start = startAdventure();
  assert.throws(() => play(start, walk("north", 41)));
  assert.throws(() => play(start, walk("__proto__")));
  assert.throws(() => play(start, [cmd("learn", "x".repeat(41))]));
  assert.throws(() => play(start, [cmd("buy", "1", "2", "3")]));
  assert.deepEqual(start, startAdventure());
});
