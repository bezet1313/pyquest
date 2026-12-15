// Combat is deterministic. A player can retry a program against the same turn.
export type Slot = "focus" | "armor" | "charm";
export type Stats = {
  maxHp: number;
  attack: number;
  defense: number;
  strength: number;
  dexterity: number;
  intelligence: number;
  endurance: number;
  luck: number;
  resistance: number;
};
export type Item = {
  id: string;
  name: string;
  slot: Slot;
  bonus: Partial<Stats>;
  price: number;
  description: string;
};
export type Skill = {
  id: string;
  name: string;
  path: "Strażnik" | "Wojownik" | "Mag" | "Inżynier";
  description: string;
  cooldown: number;
  requires?: string;
};
export type Hero = {
  level: number;
  xp: number;
  hp: number;
  gold: number;
  potions: number;
  points: number;
  skills: string[];
  cooldowns?: Record<string, number>;
  inventory: string[];
  equipment: Partial<Record<Slot, string>>;
};
export type EnemyId = "slime" | "shade" | "golem" | "guardian" | "camchee";
export type Foe = {
  id: EnemyId;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  weak: string;
  resist: string;
  direction: "up" | "side";
  turn: number;
};
export type CombatAction = {
  kind: "attack" | "counter" | "defend" | "potion";
  dtype?: string;
  dodge?: string;
};

export const items: Item[] = [
  { id: "spark", name: "Iskra", slot: "focus", price: 0, bonus: { attack: 1 },
    description: "Mały odłamek gwiazdy z obozu." },
  { id: "robe", name: "Płaszcz adepta", slot: "armor", price: 0, bonus: { defense: 2 },
    description: "Podszyty wełną z doliny." },
  { id: "prism", name: "Pryzmat", slot: "focus", price: 24, bonus: { attack: 3, intelligence: 3 },
    description: "Rozszczepia światło na barwy typów." },
  { id: "mail", name: "Łuskowa zbroja", slot: "armor", price: 28, bonus: { defense: 3, endurance: 2 },
    description: "Lekka, choć każda łuska jest z kamienia." },
  { id: "ring", name: "Pierścień echa", slot: "charm", price: 20, bonus: { dexterity: 2, luck: 2 },
    description: "Drży, kiedy zbliża się trzecia tura." },
  { id: "amber", name: "Bursztyn", slot: "charm", price: 0, bonus: { strength: 2, resistance: 1 },
    description: "Zamknięte w żywicy światło odpiera mrok." },
  { id: "mantle", name: "Peleryna mgły", slot: "armor", price: 0, bonus: { defense: 2, resistance: 3 },
    description: "Chroni szczególnie przed magią." },
  { id: "crystal", name: "Kryształ run", slot: "focus", price: 0, bonus: { attack: 4, dexterity: 2 },
    description: "Pulsuje w rytmie udanych kontr." },
  { id: "crown", name: "Diadem typów", slot: "charm", price: 0, bonus: { intelligence: 3, strength: 3, maxHp: 8 },
    description: "Cztery klejnoty, cztery pieczęcie twierdzy." },
  { id: "heart", name: "Serce PyLandii", slot: "charm", price: 0, bonus: { maxHp: 12, attack: 4, resistance: 3 },
    description: "Po zwycięstwie nad Camchee serce krainy znów bije." },
];

export const skills: Skill[] = [
  { id: "insight", cooldown: 2, name: "Przeczucie", path: "Strażnik",
    description: "Ostrzega przed chybionym atakiem lub błędnym unikiem. Możesz poprawić kod bez utraty tury." },
  { id: "riposte", cooldown: 1, name: "Riposta", path: "Strażnik", requires: "insight",
    description: "Udana kontra zadaje 4 dodatkowe obrażenia." },
  { id: "aegis", cooldown: 3, name: "Egida", path: "Strażnik", requires: "riposte",
    description: "Pełny blok przy obronie. Odzyskujesz 4 HP." },
  { id: "might", cooldown: 1, name: "Krzepa", path: "Wojownik",
    description: "+2 do siły i tym samym +2 do ataku." },
  { id: "fury", cooldown: 2, name: "Drugi oddech", path: "Wojownik", requires: "might",
    description: "Przy połowie HP lub mniej atakujesz o 5 punktów mocniej." },
  { id: "execute", cooldown: 2, name: "Przełamanie", path: "Wojownik", requires: "fury",
    description: "Wróg z najwyżej połową HP otrzymuje 6 dodatkowych obrażeń przy trafieniu." },
  { id: "focus", cooldown: 1, name: "Skupienie", path: "Mag",
    description: "+3 do inteligencji. Wzmacnia ataki str, float i bool." },
  { id: "resonance", cooldown: 2, name: "Rezonans", path: "Mag", requires: "focus",
    description: "Trafienie w podatność przywraca 3 HP." },
  { id: "surge", cooldown: 3, name: "Przepływ", path: "Mag", requires: "resonance",
    description: "Udane trafienie zadaje dodatkowe 8 obrażeń." },
  { id: "alchemy", cooldown: 2, name: "Alchemia", path: "Inżynier",
    description: "Mikstura przywraca do 10 HP więcej." },
  { id: "armor", cooldown: 1, name: "Wzmocnienie", path: "Inżynier", requires: "alchemy",
    description: "+2 do obrony i +1 do odporności magicznej." },
  { id: "recharge", cooldown: 3, name: "Regenerator", path: "Inżynier", requires: "armor",
    description: "Po użyciu mikstury w walce tarcza pochłania cały cios." },
];

export function cooldown(h: Hero, id: string): number {
  const turns = h.cooldowns?.[id];
  return typeof turns === "number" && Number.isInteger(turns) && turns > 0 ? turns : 0;
}

export function isReady(h: Hero, id: string): boolean {
  return h.skills.includes(id) && cooldown(h, id) === 0;
}

function spend(h: Hero, id: string) {
  const skill = skills.find(s => s.id === id)!;
  (h.cooldowns ??= {})[id] = skill.cooldown;
}

export function newHero(): Hero {
  const h: Hero = {
    level: 1, xp: 0, hp: 0, gold: 30, potions: 3, points: 1,
    skills: [], inventory: ["spark", "robe"], equipment: { focus: "spark" },
  };
  h.hp = stats(h).maxHp;
  return h;
}

function baseStats(h: Hero): Stats {
  const n = h.level - 1;
  const s: Stats = {
    maxHp: 24 + n * 2,
    attack: 4,
    defense: 1 + Math.floor(n / 3),
    strength: 3 + Math.floor(n / 2),
    dexterity: 2 + Math.floor(n / 3),
    intelligence: 3 + Math.floor(n / 2),
    endurance: 3 + Math.floor(n / 3),
    luck: 1 + Math.floor(n / 4),
    resistance: Math.floor(n / 5),
  };
  for (const item of items) {
    if (item.id !== h.equipment[item.slot] || !h.inventory.includes(item.id)) continue;
    for (const key of Object.keys(item.bonus) as (keyof Stats)[]) {
      s[key] += item.bonus[key] ?? 0;
    }
  }
  s.maxHp += 4 * s.endurance;
  s.attack += s.strength;
  return s;
}

const MIGHT = 2, FOCUS = 3, ARMOR = 2, MAGIC_RESISTANCE = 1;

export function stats(h: Hero): Stats {
  const s = baseStats(h);
  if (isReady(h, "might")) {
    s.strength += MIGHT;
    s.attack += MIGHT;
  }
  if (isReady(h, "focus")) s.intelligence += FOCUS;
  if (isReady(h, "armor")) {
    s.defense += ARMOR;
    s.resistance += MAGIC_RESISTANCE;
  }
  return s;
}

export const LEVEL_CAP = 50;
export function xpNeeded(level: number): number {
  return 60 + 20 * (level - 1);
}

export function awardXP(h: Hero, amount: number): string[] {
  if (h.level >= LEVEL_CAP || !Number.isSafeInteger(amount) || amount <= 0) return [];
  h.xp += amount;
  const log = [`+${amount} XP.`];
  while (h.level < LEVEL_CAP && h.xp >= xpNeeded(h.level)) {
    h.xp -= xpNeeded(h.level);
    h.level++;
    h.points++;
    h.hp = stats(h).maxHp;
    log.push(`Poziom ${h.level}! +1 punkt umiejętności i pełne HP.`);
  }
  if (h.level === LEVEL_CAP) h.xp = 0;
  return log;
}

export function learn(h: Hero, id: string): string[] {
  const skill = skills.find(s => s.id === id);
  if (!skill) return ["Brak takiej umiejętności w drzewku."];
  if (h.skills.includes(id)) return [`Znasz już umiejętność „${skill.name}”.`];
  if (skill.requires && !h.skills.includes(skill.requires)) {
    return [`Najpierw naucz się „${skills.find(s => s.id === skill.requires)!.name}”.`];
  }
  if (h.points < 1) return ["Brak punktów umiejętności. Awansuj na kolejny poziom."];
  h.points--;
  h.skills.push(id);
  return [`Zdobywasz umiejętność „${skill.name}”. ${skill.description}`];
}

export function equip(h: Hero, id: string): string[] {
  const item = items.find(i => i.id === id);
  if (!item || !h.inventory.includes(id)) return ["Nie masz takiego przedmiotu w plecaku."];
  if (h.equipment[item.slot] === id) return ["Ten przedmiot jest już założony."];
  h.equipment[item.slot] = id;
  // Swapping high-HP gear must never produce free healing.
  h.hp = Math.min(h.hp, stats(h).maxHp);
  return [`Założono ${item.name}.`];
}

function restore(h: Hero, amount: number): number {
  const before = h.hp;
  h.hp = Math.min(before + amount, stats(h).maxHp);
  return h.hp - before;
}

export function potionHeal(h: Hero): number {
  return Math.ceil(stats(h).maxHp / 2) + (isReady(h, "alchemy") ? 10 : 0);
}

export function usePotion(h: Hero): string[] {
  if (h.potions <= 0) return ["Brak mikstur w plecaku."];
  const maxHp = stats(h).maxHp;
  if (h.hp >= maxHp) return ["Masz pełne HP. Mikstura zostaje w plecaku."];
  h.potions--;
  const healed = restore(h, potionHeal(h));
  if (healed > Math.ceil(maxHp / 2)) spend(h, "alchemy");
  return [`Mikstura przywraca ${healed} HP.`];
}

const sealTypes = ["int", "str", "float", "bool"];
const camcheeTypes = ["str", "bool", "float"];
const enemies = {
  slime:    { name: "Szlam Liczb",    hp: 16, attack: 5,  weak: "int",  resist: "str" },
  shade:    { name: "Cień Logiki",    hp: 20, attack: 6,  weak: "bool", resist: "float" },
  golem:    { name: "Golem Napisów",  hp: 30, attack: 7,  weak: "str",  resist: "int" },
  guardian: { name: "Strażnik Typów", hp: 60, attack: 10, weak: "int",  resist: "str" },
  camchee:  { name: "Camchee",        hp: 90, attack: 13, weak: camcheeTypes[0], resist: "int" },
};

export function spawnFoe(id: EnemyId, level: number): Foe {
  const { name, hp, attack, weak, resist } = enemies[id];
  const maxHp = hp + (id === "camchee" ? 6 : 4) * (level - 1);
  return {
    id, level, name, weak, resist, hp: maxHp, maxHp, attack: attack + level - 1,
    direction: id === "shade" ? "side" : "up", turn: 1,
  };
}

// HP tracks completed phases across saves. Waiting, healing and misses cost
// a turn, but only a successful hit can advance the ritual.
export function camcheePhase(f: Foe): number {
  const phaseHp = f.maxHp / camcheeTypes.length;
  return Math.min(camcheeTypes.length, 1 + Math.floor((f.maxHp - f.hp) / phaseHp));
}

function missReason(f: Foe, action: CombatAction): string | undefined {
  if (action.kind !== "attack" && action.kind !== "counter") return;
  if (action.kind === "counter") {
    const expected = f.direction === "up" ? "back" : "left";
    if (action.dodge !== expected) {
      return `Przy kierunku "${f.direction}" potrzebujesz dodge("${expected}").`;
    }
  }
  if (!action.dtype || !sealTypes.includes(action.dtype)) {
    return `Typ ${action.dtype ?? "?"} nie zada obrażeń. Podatność wroga to ${f.weak}.`;
  }
  if (f.id === "guardian" && action.dtype !== f.weak) {
    return `Pieczęć zatrzyma ten atak. Potrzebujesz wartości typu ${f.weak}.`;
  }
  if (f.id === "camchee") {
    if (camcheePhase(f) > 1 && action.kind !== "counter") {
      return `Camchee odbije zwykły atak. Użyj dodge() i counterattack() z wartością typu ${f.weak}.`;
    }
    if (action.dtype !== f.weak) return `Zaklęcie Camchee przerwie tylko typ ${f.weak}.`;
  }
  if (action.dtype === f.resist) {
    return `Wróg jest odporny na ${f.resist}. Użyj wartości typu ${f.weak}.`;
  }
}

function strikeDamage(h: Hero, s: Stats, f: Foe, action: CombatAction): number {
  if (f.id === "camchee") return f.maxHp / camcheeTypes.length;
  const cap = f.id === "guardian" ? Math.min(f.hp, f.maxHp / sealTypes.length) : f.hp;
  const multiplier = action.dtype === f.weak ? 2 : 1;
  let damage = s.attack * multiplier;
  if (action.dtype !== "int") damage += Math.floor(s.intelligence / 3) * multiplier;
  if (action.kind === "counter") damage += s.dexterity;
  if (f.turn % 3 === 0) damage += s.luck;

  // Don't waste skills on overkill or when a boss seal already caps the damage.
  function boost(id: string, extra: number) {
    if (damage >= cap || !isReady(h, id)) return;
    damage += extra;
    spend(h, id);
  }
  boost("might", MIGHT * multiplier);
  if (action.dtype !== "int") boost("focus", (FOCUS / 3) * multiplier);
  if (action.kind === "counter") boost("riposte", 4);
  if (h.hp * 2 <= s.maxHp) boost("fury", 5 * multiplier);
  if (f.hp * 2 <= f.maxHp) boost("execute", 6);
  boost("surge", 8);
  return Math.min(damage, cap);
}

function strike(h: Hero, s: Stats, f: Foe, action: CombatAction): string[] {
  const counter = action.kind === "counter";
  const weak = action.dtype === f.weak;
  const damage = strikeDamage(h, s, f, action);
  f.hp -= damage;
  const log = [`${counter ? "Kontra" : "Atak"} (${action.dtype}) odbiera ${damage} HP.${weak ? " Trafiasz w słaby punkt!" : ""}`];
  if (weak && h.hp < s.maxHp && isReady(h, "resonance")) {
    const heal = restore(h, 3);
    spend(h, "resonance");
    log.push(`Rezonans przywraca ${heal} HP.`);
  }
  if (f.id === "guardian" && f.hp > 0) {
    const next = sealTypes.indexOf(f.weak) + 1;
    f.weak = sealTypes[next % sealTypes.length];
    f.resist = sealTypes[(next + 1) % sealTypes.length];
    log.push(`Pęka pieczęć. Teraz użyj typu ${f.weak}.`);
  }
  if (f.id === "camchee" && f.hp > 0) {
    f.resist = f.weak;
    f.weak = camcheeTypes[camcheePhase(f) - 1];
    log.push(`Przerywasz zaklęcie! Teraz wykonaj unik i kontrę typu ${f.weak}.`);
  }
  return log;
}

export function fight(h: Hero, f: Foe, action: CombatAction, force = false): { log: string[]; warning?: string } {
  if (h.hp <= 0 || f.hp <= 0) return { log: ["Walka już się zakończyła."] };
  const miss = missReason(f, action);
  if (miss && !force && isReady(h, "insight")) {
    spend(h, "insight");
    return { log: [], warning: `Przeczucie. ${miss}` };
  }

  // Snapshot before spending. Only cooldowns already running lose a turn.
  const cooling = skills.filter(skill => cooldown(h, skill.id) > 0);
  const log: string[] = [];
  const s = baseStats(h);
  let blocked = false;
  switch (action.kind) {
    case "potion": {
      const before = h.potions;
      log.push(...usePotion(h));
      if (before === h.potions) return { log };
      if (isReady(h, "recharge")) {
        spend(h, "recharge");
        blocked = true;
        log.push("Regenerator pochłania cios.");
      }
      break;
    }
    case "defend":
      if (isReady(h, "aegis")) {
        spend(h, "aegis");
        blocked = true;
        log.push(`Egida blokuje cios i przywraca ${restore(h, 4)} HP.`);
      } else {
        log.push("Osłaniasz się przed ciosem.");
      }
      break;
    case "counter":
    case "attack":
      if (miss) {
        log.push(`Chybienie. ${miss}`);
      } else {
        log.push(...strike(h, s, f, action));
        if (action.kind === "counter") blocked = true;
      }
      break;
    default:
      return { log: ["Nieznana akcja walki."] };
  }
  if (f.hp > 0 && !blocked) {
    const magic = f.id === "shade" || f.id === "guardian" || f.id === "camchee";
    const raw = f.attack - s.defense - (magic ? s.resistance : 0);
    const divisor = action.kind === "defend" ? 4 : 1;
    const taken = (value: number) => Math.min(h.hp, Math.floor(Math.max(1, value) / divisor));
    let damage = taken(raw);
    const armored = taken(raw - ARMOR - (magic ? MAGIC_RESISTANCE : 0));
    if (armored < damage && isReady(h, "armor")) {
      spend(h, "armor");
      damage = armored;
    }
    h.hp -= damage;
    if (damage) log.push(`${f.name} odbiera ci ${damage} HP.`);
  }
  for (const { id } of cooling) {
    const left = cooldown(h, id) - 1;
    if (left > 0) h.cooldowns![id] = left;
    else delete h.cooldowns![id];
  }
  f.turn++;
  f.direction = f.direction === "up" ? "side" : "up";
  return { log };
}
