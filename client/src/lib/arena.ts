import { MAX_HP } from "../../../shared/game";

export type TrinketId = "heart" | "ward" | "spring" | "crown";
export type SkillId = "heal" | "shield";
export type Reward = {
  bossId: string; name: string; icon: string; description: string;
} & ({ kind: "trinket"; id: TrinketId } | { kind: "skill"; id: SkillId });

export const rewards: Reward[] = [
  { bossId: "basics", kind: "trinket", id: "heart", icon: "💎",
    name: "Rubin życia", description: "Zaczynasz walkę z dodatkowym sercem." },
  { bossId: "control-flow", kind: "skill", id: "heal", icon: "🌿",
    name: "Odnowa", description: "Odzyskujesz jedno utracone serce." },
  { bossId: "functions", kind: "trinket", id: "ward", icon: "🔰",
    name: "Pieczęć opieki", description: "Zaczynasz walkę z tarczą, która chroni przed pierwszym błędem." },
  { bossId: "data-structures", kind: "skill", id: "shield", icon: "🛡️",
    name: "Osłona", description: "Następny błąd nie kosztuje serca. Tarcze się nie kumulują." },
  { bossId: "oop", kind: "trinket", id: "spring", icon: "💧",
    name: "Kropla źródła", description: "Po pierwszej fazie odzyskujesz do dwóch serc." },
  { bossId: "loops-advanced", kind: "trinket", id: "crown", icon: "👑",
    name: "Korona mistrza", description: "Na początku każdej fazy otrzymujesz tarczę na jeden błąd." },
];

export type Fight = {
  phase: 0 | 1;
  hp: number;
  status: "playing" | "won" | "lost";
  trinket: TrinketId | null;
  shield: boolean;
  used: SkillId[];
};

export type ArenaState = {
  // A prefix of the guardian list. Unlocks and inventory derive from it,
  // so replays cannot award duplicate loot or affect the campaign.
  won: string[];
  equipped: TrinketId | null;
  fights: Record<string, Fight>;
  drafts: Record<string, [string | null, string | null]>;
};

export function newArena(): ArenaState {
  return { won: [], equipped: null, fights: {}, drafts: {} };
}

export function isUnlocked(state: ArenaState, id: string) {
  const index = rewards.findIndex(reward => reward.bossId === id);
  return index >= 0 && index <= state.won.length;
}

function owns(state: ArenaState, kind: Reward["kind"], id: string) {
  return rewards.some(r => r.kind === kind && r.id === id && state.won.includes(r.bossId));
}

export function maxHearts(trinket: TrinketId | null) {
  return MAX_HP + (trinket === "heart" ? 1 : 0);
}

export function equip(state: ArenaState, trinket: TrinketId | null): ArenaState {
  if (trinket !== null && !owns(state, "trinket", trinket)) return state;
  return { ...state, equipped: trinket };
}

function withFight(state: ArenaState, id: string, fight: Fight): ArenaState {
  return { ...state, fights: { ...state.fights, [id]: fight } };
}

export function startFight(state: ArenaState, id: string): ArenaState {
  if (!isUnlocked(state, id)) return state;
  // Equipment is fixed for this attempt, even if changed in the inventory.
  const trinket = state.equipped;
  return withFight(state, id, {
    phase: 0, hp: maxHearts(trinket), status: "playing", trinket,
    shield: trinket === "ward" || trinket === "crown", used: [],
  });
}

export function setDraft(state: ArenaState, id: string, phase: Fight["phase"], code: string): ArenaState {
  const fight = state.fights[id];
  if (fight?.status !== "playing" || phase !== fight.phase || code.length > 8192) return state;
  const pair: ArenaState["drafts"][string] = [...(state.drafts[id] ?? [null, null])];
  pair[phase] = code;
  return { ...state, drafts: { ...state.drafts, [id]: pair } };
}

export function canUseSkill(state: ArenaState, id: string, skill: SkillId) {
  const fight = state.fights[id];
  if (fight?.status !== "playing" || fight.used.includes(skill) || !owns(state, "skill", skill)) return false;
  return skill === "heal" ? fight.hp < maxHearts(fight.trinket) : !fight.shield;
}

export function useSkill(state: ArenaState, id: string, skill: SkillId): ArenaState {
  if (!canUseSkill(state, id, skill)) return state;
  const fight = state.fights[id];
  return withFight(state, id, {
    ...fight, used: [...fight.used, skill],
    hp: fight.hp + (skill === "heal" ? 1 : 0),
    shield: fight.shield || skill === "shield",
  });
}

// Call only after a submitted solution has been evaluated. Testing, stopping
// the interpreter and failed downloads are not combat actions.
export function submitCode(state: ArenaState, id: string, passed: boolean): ArenaState {
  const fight = state.fights[id];
  if (fight?.status !== "playing") return state;
  if (!passed) {
    const hp = fight.shield ? fight.hp : fight.hp - 1;
    return withFight(state, id, { ...fight, hp, shield: false, status: hp ? "playing" : "lost" });
  }
  if (fight.phase === 0) {
    const hp = fight.trinket === "spring" ? Math.min(fight.hp + 2, maxHearts(fight.trinket)) : fight.hp;
    return withFight(state, id, { ...fight, phase: 1, hp, shield: fight.shield || fight.trinket === "crown" });
  }
  const won = state.won.includes(id) ? state.won : [...state.won, id];
  return withFight({ ...state, won }, id, { ...fight, status: "won" });
}

function valid(state: ArenaState) {
  if (!state || !Array.isArray(state.won) || state.won.length > rewards.length ||
      state.won.some((id, i) => id !== rewards[i].bossId) ||
      (state.equipped !== null && !owns(state, "trinket", state.equipped))) return false;
  for (const map of [state.fights, state.drafts]) {
    if (!map || typeof map !== "object" || Array.isArray(map)) return false;
  }
  if (state.won.some(id => !state.fights[id])) return false;
  for (const [id, f] of Object.entries(state.fights)) {
    if (!isUnlocked(state, id) || !f || (f.phase !== 0 && f.phase !== 1) ||
        !["playing", "won", "lost"].includes(f.status) ||
        (f.trinket !== null && !owns(state, "trinket", f.trinket)) ||
        !Number.isInteger(f.hp) || f.hp < 0 || f.hp > maxHearts(f.trinket) ||
        (f.hp === 0) !== (f.status === "lost") ||
        (f.status === "won" && (f.phase !== 1 || !state.won.includes(id))) ||
        typeof f.shield !== "boolean" || !Array.isArray(f.used) ||
        f.used.some(skill => !owns(state, "skill", skill)) || new Set(f.used).size !== f.used.length) return false;
    const canGuard = f.trinket === "ward" || f.trinket === "crown" || f.used.includes("shield");
    if (f.shield && (!canGuard || f.hp === 0)) return false;
  }
  return Object.entries(state.drafts).every(([id, pair]) =>
    isUnlocked(state, id) && state.fights[id] && Array.isArray(pair) && pair.length === 2 &&
    pair.every(code => code === null || (typeof code === "string" && code.length <= 8192)));
}

const key = (playerId: number) => `pyquest_arena_v1_${playerId}`;

export function loadArena(playerId: number): ArenaState {
  try {
    const raw = localStorage.getItem(key(playerId));
    if (raw) {
      const state: ArenaState = JSON.parse(raw);
      if (valid(state)) return state;
    }
  } catch { /* Unavailable storage or an incomplete save. */ }
  return newArena();
}

export function saveArena(playerId: number, state: ArenaState): boolean {
  try {
    if (!valid(state)) return false;
    localStorage.setItem(key(playerId), JSON.stringify(state));
    return true;
  } catch { return false; }
}

export function clearArena(playerId: number) {
  try { localStorage.removeItem(key(playerId)); } catch { /* Storage disabled. */ }
}
