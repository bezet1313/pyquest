import { maps, type Zone, type Point } from "./maps";
import { awardXP, equip, fight, items, learn, newHero, spawnFoe, stats, usePotion,
  type Hero, type Foe, type CombatAction, type EnemyId } from "./rules";

type Position = { x: number; y: number };
export type Step = Position & { facing: string };
export type Adventure = Step & {
  zone: Zone;
  hero: Hero;
  enemy: Foe | null;
  previous: Position;
  removed: string[];
  herbs: number;
  errand: "new" | "active" | "done";
  brewed: boolean;
  drop: (Position & { zone: Zone; gold: number }) | null;
};
export type Command = { op: string; args: string[] };
export type Outcome = { state: Adventure; path: Step[]; log: string[]; warning?: string };
export const directions: Record<string, [number, number]> = {
  north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0],
};
export const zoneName = { valley: "Dolina Iskier", keep: "Twierdza Początków" };

export function startAdventure(): Adventure {
  return {
    ...maps.valley.spawn, zone: "valley", facing: "north", hero: newHero(),
    enemy: null, previous: maps.valley.spawn, removed: [], herbs: 0,
    errand: "new", brewed: false, drop: null,
  };
}

export function adjacent(a: Position, b: Position) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;
}
export function near(s: Adventure, kind: Point["kind"]) {
  return maps[s.zone].points.find(p => !s.removed.includes(p.id) && p.kind === kind && adjacent(s, p));
}

export function atPortal(s: Adventure) {
  return s.zone === "keep" && s.removed.includes("keeper") && !s.removed.includes("camchee")
    && maps.keep.points.some(p => p.kind === "boss" && adjacent(s, p));
}

const encounters: Record<EnemyId, { id?: string; xp: number; gold: number; item?: string }> = {
  slime: { id: "wild", xp: 40, gold: 12 },
  shade: { xp: 35, gold: 8 },
  golem: { id: "guard", xp: 65, gold: 16, item: "mantle" },
  camchee: { id: "camchee", xp: 240, gold: 80, item: "heart" },
  guardian: { id: "keeper", xp: 120, gold: 40, item: "crown" },
};

function loot(h: Hero, id: string) {
  h.inventory.push(id);
  return "Zdobywasz " + items.find(i => i.id === id)!.name + ".";
}

function resolveFight(s: Adventure, log: string[]) {
  const f = s.enemy!, h = s.hero;
  if (h.hp <= 0) {
    const gold = Math.ceil(h.gold / 4);
    if (gold) {
      // Only a single cache. Keep previously lost gold recoverable on another defeat.
      s.drop = { x: s.x, y: s.y, zone: s.zone, gold: gold + (s.drop?.gold ?? 0) };
      h.gold -= gold;
    }
    Object.assign(s, maps.valley.spawn, { zone: "valley", enemy: null, facing: "north" });
    h.hp = stats(h).maxHp;
    log.push("Wracasz do ogniska z pełnym HP." + (gold ? " Przy miejscu porażki użyj recover(), aby odzyskać złoto." : ""));
  } else if (f.hp <= 0) {
    const reward = encounters[f.id];
    if (reward.id) s.removed.push(reward.id);
    h.gold += reward.gold;
    log.push("Wygrana! +" + reward.gold + " złota.");
    if (reward.item) log.push(loot(h, reward.item));
    log.push(...awardXP(h, reward.xp));
    if (f.id === "guardian") log.push("Spod tronu wyłania się portal. Wejdź przez enter(), by zmierzyć się z Camchee.");
    if (f.id === "camchee") log.push("Szczelina zamknięta! Camchee nie może już przyzywać monstrów do PyLandii.");
    s.enemy = null;
  }
}

function battleTurn(s: Adventure, actions: Command[], force: boolean): Outcome {
  const log: string[] = [];
  const result: Outcome = { state: s, path: [], log };
  const last = actions[actions.length - 1];
  const pair = actions.length === 2 && actions[0].op === "dodge" && last.op === "counterattack";
  if (actions.length !== 1 && !pair) {
    log.push("W turze wykonaj jedną akcję. Unik i kontratak liczą się razem.");
    return result;
  }
  let action: CombatAction;
  switch (last.op) {
    case "attack": action = { kind: "attack", dtype: last.args[0] }; break;
    case "counterattack":
      if (!pair) {
        log.push("Zacznij kontrę od dodge(). Wybierz unik w tył lub w lewo.");
        return result;
      }
      action = { kind: "counter", dodge: actions[0].args[0], dtype: last.args[0] };
      break;
    case "dodge":
      log.push("Dopisz counterattack(moc) po uniku w tym samym programie.");
      return result;
    case "defend": action = { kind: "defend" }; break;
    case "use_potion": action = { kind: "potion" }; break;
    case "flee":
      Object.assign(s, s.previous, { enemy: null });
      log.push("Wycofujesz się. Przeciwnik odzyska siły.");
      return result;
    case "learn": log.push(...learn(s.hero, last.args[0])); return result;
    case "equip": log.push(...equip(s.hero, last.args[0])); return result;
    default:
      log.push("Trwa walka. Użyj attack(), defend(), kontry, mikstury lub flee().");
      return result;
  }
  const turn = fight(s.hero, s.enemy!, action, force);
  if (turn.warning) return { ...result, warning: turn.warning };
  log.push(...turn.log);
  resolveFight(s, log);
  return result;
}

function purchase(h: Hero, id: string) {
  const item = items.find(i => i.price > 0 && i.id === id);
  const price = item?.price ?? (id === "potion" ? 6 : 0);
  if (!price) return "Brak takiego produktu. Zobacz ofertę kramu.";
  if (item && h.inventory.includes(id)) return "Masz już ten przedmiot.";
  if (h.gold < price) return "Potrzebujesz " + price + " złota.";
  h.gold -= price;
  if (item) return loot(h, item.id);
  h.potions++;
  return "Kupujesz miksturę za 6 złota.";
}

function interact(s: Adventure, { op, args }: Command): string[] {
  const id = args[0], h = s.hero;
  switch (op) {
    case "learn": return learn(h, id);
    case "equip": return equip(h, id);
    case "use_potion": return usePotion(h);
    case "rest":
      if (!near(s, "camp")) return ["Odpocznij przy ognisku w dolinie."];
      h.hp = stats(h).maxHp;
      h.cooldowns = {};
      return ["Ognisko przywraca pełne HP i odnawia wszystkie umiejętności."];
    case "enter":
      if (atPortal(s)) {
        s.previous = { x: s.x, y: s.y };
        s.enemy = spawnFoe("camchee", h.level);
        return ["Camchee otwiera szczelinę. Rozbij zaklęcie przywołania, zanim kolejne monstra dotrą do PyLandii."];
      }
      if (near(s, "entrance")) {
        Object.assign(s, maps.keep.spawn, { zone: "keep", facing: "north" });
        return ["Wchodzisz do twierdzy. Na północy czeka Golem Napisów."];
      }
      if (near(s, "exit")) {
        const { x, y } = maps.valley.points.find(p => p.kind === "entrance")!;
        Object.assign(s, { x, y, zone: "valley", facing: "south" });
        return ["Wracasz do doliny."];
      }
      return ["Podejdź do bramy lub wyjścia."];
    case "talk":
      if (!near(s, "npc")) return ["Podejdź do Miry na zachód od ogniska."];
      if (s.errand === "done") return [s.removed.includes("camchee")
        ? "Mira mówi „PyLandia jest wolna. Teraz możemy odbudować wioskę”."
        : "Mira mówi „To Camchee sprowadził monstra. Strażnik skrywa przejście pod tronem”." ];
      if (s.brewed) {
        s.errand = "done";
        h.gold += 12;
        return ["Mira zapisuje twoją recepturę. +12 złota.", ...awardXP(h, 25)];
      }
      s.errand = "active";
      return ["Mira prosi o recepturę. Zbierz zioła za kramem, uwarz miksturę i wróć do niej."];
    case "buy": return [near(s, "shop") ? purchase(h, id) : "Stań obok kramu w dolinie."];
    case "collect": {
      const herb = near(s, "herb");
      if (!herb) return ["Brak ziół w zasięgu. Szukaj ich na wschód od kramu."];
      s.removed.push(herb.id);
      s.herbs += 2;
      return ['Zbierasz 2 zioła. Użyj craft("potion").'];
    }
    case "craft":
      if (id !== "potion") return ['Znasz recepturę craft("potion").'];
      if (!s.herbs) return ["Potrzebujesz jednego zioła. Zbierz je przy kramie."];
      s.herbs--; h.potions++; s.brewed = true;
      return ["Warzysz miksturę. Pozostałe zioła — " + s.herbs + "."];
    case "open_chest": {
      const box = near(s, "chest");
      if (!box) return ["Podejdź do zamkniętej skrzyni."];
      if (box.id === "vault" && (args[0] !== "int" || args[1] !== "7")) {
        return ['Zamek pokazuje napis "07". Przekaż do open_chest() jego wartość jako liczbę całkowitą.'];
      }
      s.removed.push(box.id);
      h.gold += 10;
      return [loot(h, box.id === "vault" ? "crystal" : "amber"), "+10 złota."];
    }
    case "recover": {
      if (!s.drop || s.drop.zone !== s.zone || !adjacent(s, s.drop)) return ["Podejdź do sakiewki po ostatniej porażce."];
      const gold = s.drop.gold;
      h.gold += gold; s.drop = null;
      return ["Odzyskujesz " + gold + " złota."];
    }
    default: return ["Ta komenda wymaga walki."];
  }
}

// Python can propose commands, never a new save. Recheck every step against
// the actual map and stop the program on a collision, encounter or zone change.
export function play(state: Adventure, actions: Command[], force = false, random = Math.random): Outcome {
  if (!Array.isArray(actions) || actions.length > 40 || actions.some(a =>
    typeof a?.op !== "string" || !Array.isArray(a.args) || a.args.length > 2 ||
    a.args.some((v: unknown) => typeof v !== "string" || v.length > 40))) {
    throw new Error("Nieprawidłowa sekwencja komend.");
  }
  const s: Adventure = JSON.parse(JSON.stringify(state));
  const result: Outcome = { state: s, log: [], path: [] };
  if (!actions.length) return result;
  if (s.enemy) return battleTurn(s, actions, force);
  for (const action of actions) {
    if (action.op !== "move") {
      result.log.push(...interact(s, action));
      if (s.zone !== state.zone || s.enemy) break;
      continue;
    }
    const dir = action.args[0];
    if (!Object.hasOwn(directions, dir)) throw new Error("Nieznany kierunek.");
    const [dx, dy] = directions[dir];
    const x = s.x + dx, y = s.y + dy, tile = maps[s.zone].grid[y]?.[x];
    if (!tile || tile === "#") {
      result.log.push("Przeszkoda. Wybierz inny kierunek.");
      break;
    }
    const point = maps[s.zone].points.find(p => p.x === x && p.y === y && !s.removed.includes(p.id));
    if (point?.kind === "boss" && !s.removed.includes("guard")) {
      result.log.push("Pieczęć zamknięta. Pokonaj najpierw Golema na polu (8, 5).");
      break;
    }
    s.previous = { x: s.x, y: s.y };
    s.x = x; s.y = y; s.facing = dir;
    result.path.push({ x, y, facing: dir });
    const foe = point?.kind === "boss" ? "guardian"
      : point?.kind === "enemy" ? (s.zone === "valley" ? "slime" : "golem")
      : tile === "g" && random() < 0.18 ? "shade" : null;
    if (foe) {
      s.enemy = spawnFoe(foe, s.hero.level);
      result.log.push(s.enemy.name + " na twojej drodze. Zaczynasz walkę.");
      break;
    }
  }
  if (!result.log.length && result.path.length) result.log.push("Docierasz na pole (" + s.x + ", " + s.y + ").");
  return result;
}
