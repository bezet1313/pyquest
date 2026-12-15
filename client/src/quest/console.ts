import { executePython } from "@/python/runtime";
import commands from "./commands.py?raw";
import { maps } from "./maps";
import { atPortal, near, startAdventure, type Adventure, type Command } from "./adventure";
import { stats } from "./rules";

export const counter = `if enemy.attack_direction == "up":
    dodge("back")
else:
    dodge("left")
counterattack(moc)`;

export const initialLibrary = `def kontra(moc):
    if enemy.attack_direction == "up":
        dodge("back")
    else:
        dodge("left")
    counterattack(moc)`;

export function suggested(s: Adventure) {
  if (s.enemy?.id === "camchee") return 'moc = "światło"\nattack(moc)';
  if (s.enemy) return s.enemy.id === "golem" ? 'moc = "iskra"\nattack(moc)' : 'moc = 7\nattack(moc)';
  if (atPortal(s) || near(s, "entrance")) return "enter()";
  if (near(s, "chest")) return 'open_chest()';
  if (near(s, "npc")) return "talk()";
  if (near(s, "herb")) return "collect()";
  if (s.zone === "keep" && s.removed.includes("camchee")) return s.y === 9 ? 'enter()' : 'move("south", ' + Math.max(1, 9 - s.y) + ')';
  const targetY = s.zone === "valley" ? 3 : s.removed.includes("guard") ? 2 : 5;
  if (s.x === 8 && s.y > targetY) return 'move("north", ' + (s.y - targetY) + ')';
  return "scan()";
}

export type QuestSave = { state: Adventure; code: string; library: string };
export function readSave(id: number): QuestSave {
  try {
    const save: QuestSave = JSON.parse(localStorage.getItem("pyquest_rpg2_" + id) || "null");
    const s = save?.state;
    const tile = maps[s?.zone]?.grid?.[s?.y]?.[s?.x];
    if (tile && tile !== "#" && s.hero?.hp > 0 && s.hero.equipment &&
      [s.removed, s.hero.inventory, s.hero.skills].every(Array.isArray) &&
      typeof save.library === "string" && typeof save.code === "string") return save;
  } catch { /* Corrupt or unavailable local storage. */ }
  const state = startAdventure();
  return { state, code: suggested(state), library: initialLibrary };
}
export function writeSave(id: number, save: QuestSave) {
  try {
    localStorage.setItem("pyquest_rpg2_" + id, JSON.stringify(save));
    return true;
  } catch { return false; }
}

export async function plan(save: QuestSave, signal: AbortSignal, running: () => void) {
  const { state: s, code, library } = save;
  const data = JSON.stringify({ code, library, x: s.x, y: s.y, grid: maps[s.zone].grid,
    hero: { ...s.hero, herbs: s.herbs, cooldowns: s.hero.cooldowns ?? {} }, enemy: s.enemy, maxHp: stats(s.hero).maxHp });
  // Pass the submission as data to the isolated Python runner. No user source
  // is interpolated into the command definitions or executed on the server.
  const source = commands + "\n_run(" + JSON.stringify(data) + ")";
  const result = await executePython({ code: source, checks: [] }, signal, running);
  if (result.error) throw new Error(result.error.name + " · " + result.error.message);
  if (result.truncated) throw new Error("Skróć program i spróbuj ponownie.");
  let parsed: { actions: Command[]; out: string; error?: string };
  try { parsed = JSON.parse(result.stdout); }
  catch { throw new Error("Nie udało się odczytać wyniku. Sprawdź program i bibliotekę."); }
  if (typeof parsed?.out !== "string") throw new Error("Nieprawidłowy wynik Pythona.");
  if (parsed.error) throw new Error(parsed.error);
  return parsed;
}
