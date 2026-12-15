import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import {
  ArrowLeft, ArrowRight, Backpack, BookOpen, Braces, Castle, Check, ChevronRight, Coins,
  Eye, FlaskConical, Heart, Map as MapIcon, Play, Sparkles, Square, Trophy, Waypoints,
} from "lucide-react";
import { enablePythonWarmup } from "@/python/runtime";
import { PythonEditor } from "@/components/PythonEditor";
import { BattleScene } from "./BattleScene";
import { WorldMap } from "./WorldMap";
import { Inventory, SkillTree } from "./Pack";
import { Examples, Guide, goal } from "./Guide";
import { play, zoneName, type Adventure, type Command, type Outcome, type Step } from "./adventure";
import { camcheePhase, cooldown, skills, stats, xpNeeded, LEVEL_CAP } from "./rules";
import { plan, readSave, suggested, writeSave } from "./console";
import "./quest.css";

export function QuestLink() {
  const [, navigate] = useLocation();
  return <button className="q-link" data-testid="button-quest" onClick={() => navigate("/quest")}>
    <Castle size={30}/><span><b>PyQuest 2.0</b><small>Dolina Iskier · graj w RPG</small></span><ChevronRight/>
  </button>;
}

function Logo() {
  return <div className="q-logo"><Castle aria-hidden/>PyQuest <span>2.0</span></div>;
}

export function QuestStart({name, change, busy, error, start}: {
  name: string; change: (s: string) => void; busy: boolean; error: boolean; start: () => void;
}) {
  const [, navigate] = useLocation();
  return <main className="quest q-intro">
    <div><Logo/><div className="q-frame"><WorldMap zone="valley" x={8} y={8} facing="north" removed={[]}/></div>
      <form onSubmit={e => { e.preventDefault(); if (!busy && name.trim()) start(); }}>
        <span className="q-kicker">Rozdział 01 · Zmienne i typy</span>
        <h1>Dolina Iskier</h1>
        <p>Camchee otworzył szczelinę i sprowadził monstra do PyLandii. Napisz pierwszy program, by dotrzeć do twierdzy.</p>
        <label htmlFor="quest-name">Imię bohatera</label>
        <input id="quest-name" value={name} onChange={e => change(e.target.value)}
          data-testid="input-name" placeholder="Wpisz imię" maxLength={64} required />
        {error && <p role="alert">Nie udało się utworzyć postaci. Spróbuj ponownie.</p>}
        <button className="q-play" data-testid="button-start" disabled={busy || !name.trim()}>
          {busy ? "Wczytywanie…" : "Rozpocznij wyprawę"}<ArrowRight size={19}/>
        </button>
      </form>
      <button className="q-classic" onClick={() => navigate("/")}>Kampania klasyczna</button>
    </div>
  </main>;
}

const tabs = [
  ["game", "Wyprawa", MapIcon], ["pack", "Plecak", Backpack], ["skills", "Drzewko", Waypoints],
  ["guide", "Księga", BookOpen], ["library", "Funkcje", Braces],
] as const;
type Tab = typeof tabs[number][0];
type Pending = { actions: Command[]; out: string; message: string };

function View({s, step, name}: {s: Adventure; step: Step | null; name: string}) {
  const h = s.hero, f = s.enemy, pos = step ?? s, maxHp = stats(h).maxHp;
  return <section className="q-visual">
    <div className="q-title">
      <h1>{f?.id === "camchee" ? "Szczelina Camchee" : zoneName[s.zone]}</h1>
      <span>{f ? "Tura " + f.turn : "X " + pos.x + " · Y " + pos.y}</span>
    </div>
    <div className="q-frame">
      {f ? <div data-testid="quest-battle" data-enemy={f.id} data-turn={f.turn} data-weak={f.weak} data-resist={f.resist}>
        <BattleScene enemyId={f.id} enemyName={f.name} hp={h.hp} maxHp={maxHp} foeHp={f.hp} foeMaxHp={f.maxHp}
          level={h.level} foeLevel={f.level} turn={f.turn} playerName={name} equipment={h.equipment}/>
      </div> : <div data-testid="quest-map" data-zone={s.zone} data-x={pos.x} data-y={pos.y}>
        <WorldMap zone={s.zone} x={pos.x} y={pos.y} facing={pos.facing} removed={s.removed}
          drop={s.drop?.zone === s.zone ? s.drop : null}/>
      </div>}
      <div className="q-vitals">
        <b data-testid="quest-hp"><Heart size={16} fill="currentColor"/>{h.hp}/{maxHp}</b>
        <span><Sparkles size={16}/>{h.level === LEVEL_CAP ? "MAX" : h.xp + "/" + xpNeeded(h.level) + " XP"}</span>
        <span aria-label={h.potions + " mikstur"}><FlaskConical size={16}/>{h.potions}</span>
        <span aria-label={h.gold + " złota"}><Coins size={16}/>{h.gold}</span>
      </div>
    </div>
    {f && <div className="q-enemy">
      <span>Podatność <b>{f.weak}</b></span>
      <span>Odporność <b>{f.id === "guardian" || f.id === "camchee" ? "inne typy" : f.resist}</b></span>
      <span>Cios <b>{f.direction === "up" ? "z góry" : "z boku"}</b></span>
    </div>}
    {f && h.skills.length > 0 && <div className="q-cds" aria-label="Czas odnowienia umiejętności">
      {skills.filter(skill => h.skills.includes(skill.id)).map(skill => {
        const left = cooldown(h, skill.id);
        return <span key={skill.id} data-testid={"quest-cd-" + skill.id} data-resting={left > 0}>
          {skill.name} · {left ? left + (left === 1 ? " tura" : " tury") : "gotowe"}
        </span>;
      })}
    </div>}
    <div className="q-objective" data-testid={s.removed.includes("camchee") ? "quest-complete" :
      s.removed.includes("keeper") && !f ? "quest-portal" : undefined}>
      {s.removed.includes("camchee") && !f ? <Trophy size={18}/> : <MapIcon size={18}/>}
      {goal(s)}
    </div>
    {f?.id === "camchee" && camcheePhase(f) >= 2 &&
      <p className="q-phase">Użyj dodge() i counterattack() w tej samej turze. Sam atak nie przebije osłony.</p>}
  </section>;
}

export function QuestSession({playerId, name}: {playerId: number; name: string}) {
  const [, navigate] = useLocation();
  const [save, change] = useState(() => readSave(playerId));
  const { state: s, code, library } = save;
  const [saved, setSaved] = useState(true);
  const [tab, select] = useState<Tab>("game");
  const [prior, setPrior] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const ref = useRef<AbortController | null>(null);
  const warningRef = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  useEffect(() => enablePythonWarmup(), []);
  useEffect(() => { setSaved(writeSave(playerId, save)); }, [save, playerId]);
  useEffect(() => {
    window.scrollTo({top: 0, behavior: "instant"});
    return () => { ref.current?.abort(); ref.current = null; };
  }, []);
  useEffect(() => {
    if (pending) warningRef.current?.scrollIntoView({block: "nearest"});
  }, [pending]);

  function open(t: Tab) {
    if (ref.current) return;
    select(t);
    window.scrollTo({top: 0, behavior: "instant"});
  }
  function insert(text: string) {
    if (ref.current) return;
    setPending(null);
    if (text !== code && code.trim()) setPrior(code);
    change({ ...save, code: text });
    if (tab !== "game") select("game");
    requestAnimationFrame(() => editor.current?.scrollIntoView({block: "nearest"}));
  }
  function commit(result: Outcome, out: string) {
    const next = result.state;
    const transitioned = s.zone !== next.zone || !!s.enemy !== !!next.enemy;
    const followRoute = code === suggested(s) && result.path.length > 0;
    const nextCode = transitioned || followRoute ? suggested(next) : code;
    if (code !== nextCode) setPrior(code);
    change({ ...save, state: next, code: nextCode });
    setPending(null);
    setError(false);
    const messages = result.log.length > 7 ? [...result.log.slice(0, 2), "…", ...result.log.slice(-5)] : result.log;
    setNotice([out, messages.join(" ")].filter(Boolean).join("\n") || "Kod poprawny. Użyj print(), aby wyświetlić wynik.");
    if (transitioned) window.scrollTo({top: 0, behavior: "instant"});
  }
  async function run() {
    if (ref.current || !code.trim() || pending) return;
    const controller = new AbortController();
    ref.current = controller;
    setError(false);
    setBusy("Uruchamiam Pythona…");
    try {
      const {actions, out} = await plan(save, controller.signal, () => setBusy("Wykonuję kod…"));
      if (ref.current !== controller) return;
      const result = play(s, actions);
      if (result.warning) {
        // The warning itself spends Insight. Persist its cooldown before the
        // player cancels, confirms or reloads this turn.
        change({...save, state: result.state});
        setNotice("Tura wstrzymana. Przeczucie odnawia się przez 2 tury.");
        setPending({ actions, out, message: result.warning });
        return;
      }
      if (result.path.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setBusy("W drodze…");
        for (const move of result.path) {
          setStep(move);
          await new Promise(done => setTimeout(done, 120));
          if (controller.signal.aborted) return;
        }
      }
      commit(result, out);
    } catch (e) {
      if (ref.current === controller) {
        setError(true);
        setNotice(e instanceof Error ? e.message : "Sprawdź program i spróbuj ponownie.");
      }
    } finally {
      if (ref.current === controller) {
        ref.current = null;
        setStep(null);
        setBusy("");
      }
    }
  }

  return <main className="quest">
    <div className="q-shell">
      <header className="q-top">
        <button title="Kampania klasyczna" aria-label="Kampania klasyczna" onClick={() => navigate("/")}><ArrowLeft size={20}/></button>
        <Logo/>
        <span className="q-name">{name}</span><b>Poz. {s.hero.level}</b>
      </header>
      <nav className="q-tabs" aria-label="Wyprawa">
        {tabs.map(([id, label, Icon]) => <button key={id} disabled={!!busy} aria-pressed={tab === id}
          data-testid={"quest-tab-" + id} onClick={() => open(id)}>
          <Icon size={19}/>{label}{id === "skills" && s.hero.points > 0 && <sup>{s.hero.points}</sup>}
        </button>)}
      </nav>
      {!saved && <p role="alert" className="q-unsaved">Zapis lokalny jest niedostępny. Zamknięcie gry może usunąć postęp.</p>}
      <div className={"q-layout" + (tab === "game" ? "" : " q-menu")}>
        <div className="q-left">
          <View s={s} step={step} name={name}/>
          <div className={"q-log" + (error ? " is-error" : "")} data-testid="quest-log" role="status">
            {busy || notice || (s.enemy ? "Sprawdź podatność. Ustaw wartość moc i uruchom kod." :
              s.removed.includes("camchee") ? "Szczelina jest zamknięta. W plecaku czeka Serce PyLandii." :
              s.removed.includes("keeper") ? "Pod tronem Strażnika otworzył się portal do Camchee." :
              s.zone === "keep" ? "Wznawiasz wyprawę w twierdzy. W Księdze znajdziesz mapę i przykłady kodu." :
              "Camchee sprowadził monstra do PyLandii. Uruchom kod, by ruszyć w stronę twierdzy.")}
          </div>
        </div>
        <section className="q-right">
          {tab === "pack" && <Inventory hero={s.hero} insert={insert}/>}
          {tab === "skills" && <SkillTree hero={s.hero} insert={insert}/>}
          {tab === "guide" && <Guide state={s} insert={insert}/>}
          {tab === "game" && <div ref={editor} className="q-console">
            <div className={code.split("\n").length > 3 ? "q-actions more-lines" : "q-actions"}>
              {prior && !busy && <button className="q-undo" title="Przywróć poprzedni kod" onClick={() => insert(prior)}>Cofnij</button>}
              <PythonEditor testId="quest-code" value={code} readOnly={!!busy} onRun={run}
                onChange={text => {setPending(null); change({...save, code: text});}}/>
              {pending && <div className="q-warning" role="alert" ref={warningRef} data-testid="quest-warning">
                <p><Eye size={18}/>{pending.message}</p>
                <div><button data-testid="quest-cancel" onClick={() => {setPending(null); setNotice("Akcja anulowana. Przez 2 tury atakujesz bez ostrzeżenia.");}}>Popraw kod</button>
                  <button data-testid="quest-force" onClick={() => commit(play(s, pending.actions, true), pending.out)}>Ryzykuj</button></div>
              </div>}
              <button className="q-play" data-testid="quest-run" disabled={!!busy || !code.trim() || !!pending}
                aria-busy={!!busy} onClick={run}><Play size={18} fill="currentColor"/>{busy || "Uruchom kod"}</button>
              {busy && <button className="q-stop" onClick={() => ref.current?.abort()}><Square size={15}/> Przerwij</button>}
            </div>
            <fieldset disabled={!!busy}>
              <legend>Wstaw do edytora</legend>
              <Examples state={s} insert={insert} code={code}/>
            </fieldset>
          </div>}
          {tab === "library" && <div className="q-library">
            <h2><Braces/>Moje funkcje</h2>
            <p>Te definicje wczytują się przed każdą turą. Tutaj zapisz funkcję, a na wyprawie wywołaj ją z argumentem. Zwykłe zmienne z edytora znikają po turze.</p>
            <PythonEditor testId="quest-library" value={library} onChange={text => {
              setPending(null); change({...save, library: text});
            }}/>
            <small>{saved ? <><Check size={16}/>Zapisano na tym urządzeniu</> : "Zapis niedostępny"}</small>
            <button className="q-play" onClick={() => insert('kontra("iskra")')}>Wstaw przykład kontry<ArrowRight size={18}/></button>
          </div>}
        </section>
      </div>
    </div>
  </main>;
}
