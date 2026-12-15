import { useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "wouter";
import { Check, Heart, LockKeyhole, Shield, Sparkles } from "lucide-react";
import { PlayerStatus, usePlayer } from "@/components/PlayerStatus";
import { PythonPanel } from "@/components/PythonPanel";
import { Guardian } from "@/components/Guardian";
import { curriculum } from "@/data/curriculum";
import { bosses } from "@/data/bosses";
import {
  type ArenaState, type Reward, canUseSkill, equip, isUnlocked, loadArena, maxHearts,
  rewards, saveArena, setDraft, startFight, submitCode, useSkill as activate,
} from "@/lib/arena";
import "../arena.css";

export function ArenaLink({ playerId }: { playerId: number }) {
  const [, navigate] = useLocation();
  const { won } = loadArena(playerId);
  return <button className="arena-link" onClick={() => navigate("/arena")} data-testid="button-arena">
    <Guardian id={bosses[won.length % bosses.length].id} size={56} />
    <span><strong>Arena strażników</strong>
      <small>{won.length === bosses.length ? "Wszyscy pokonani" : "Pojedynki na kod"}</small></span>
    <b>{won.length}/{bosses.length}</b>
  </button>;
}

export default function Arena() {
  const { data: player, error, refetch } = usePlayer();
  const { bossId } = useParams<{ bossId?: string }>();
  if (!player) return <PlayerStatus error={error} retry={refetch} />;
  return <ArenaSession key={player.id} playerId={player.id} bossId={bossId} />;
}

type Action = (state: ArenaState) => ArenaState;
type Change = (action: Action) => void;

function Treasure({ reward, state, change }: { reward: Reward; state: ArenaState; change: Change }) {
  const equipped = reward.id === state.equipped;
  return <div className="arena-treasure">
    <span aria-hidden>{reward.icon}</span>
    <div><strong>{reward.name}</strong><p>{reward.description}</p></div>
    {reward.kind === "trinket" ?
      <button className="arena-small" data-testid={`equip-${reward.id}`} aria-pressed={equipped}
        onClick={() => change(s => equip(s, equipped ? null : reward.id))}>
        {equipped ? "Zdejmij" : "Załóż"}
      </button> : <small>1× na walkę</small>}
  </div>;
}

function ArenaSession({ playerId, bossId }: { playerId: number; bossId?: string }) {
  const [, navigate] = useLocation();
  const [state, setState] = useState(() => loadArena(playerId));
  const latest = useRef(state);
  const [saved, setSaved] = useState(true);
  const [notice, setNotice] = useState("");
  const index = bosses.findIndex(b => b.id === bossId);
  const boss = bosses[index];
  const unlocked = boss && isUnlocked(state, boss.id);
  const fight = unlocked ? state.fights[boss.id] : undefined;
  const loot = rewards.filter(r => state.won.includes(r.bossId));
  const skills = loot.filter(r => r.kind === "skill");
  const prize = rewards[index];
  const next = bosses[index + 1];

  // A skill can be used while Python is running. Apply its eventual result to
  // the latest fight, never to the stale snapshot from the start of the run.
  function change(action: Action) {
    const updated = action(latest.current);
    if (updated === latest.current) return;
    latest.current = updated;
    setState(updated);
    setSaved(saveArena(playerId, updated));
  }

  useEffect(() => {
    if (unlocked && !fight) change(s => startFight(s, boss.id));
  }, [bossId, unlocked, fight]);
  useEffect(() => {
    setNotice("");
  }, [bossId]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [bossId, fight?.phase, fight?.status]);

  function enter(id: string) {
    if (!isUnlocked(state, id)) return;
    if (state.fights[id]?.status !== "playing") change(s => startFight(s, id));
    navigate(`/arena/${id}`);
  }
  function submit(passed: boolean) {
    const before = latest.current.fights[boss.id];
    if (before.status !== "playing" || before.phase !== fight?.phase) return;
    change(s => submitCode(s, boss.id, passed));
    const after = latest.current.fights[boss.id];
    const healed = after.hp - before.hp;
    setNotice(passed
      ? (before.phase === 0 ? "Pierwsza pieczęć otwarta!" + (healed > 0 ? ` +${healed} ❤` : "") : "")
      : before.shield ? "Tarcza pochłonęła błąd." : "Tracisz serce. Popraw kod i spróbuj ponownie.");
  }
  const done = state.won.length;
  const back = unlocked ? "/arena" : "/";
  const phase = fight && boss.phases[fight.phase];
  const won = fight?.status === "won";

  return <div className="app-shell arena-shell">
    <header className="topbar">
      <button className="back-btn" data-testid="arena-back" onClick={() => navigate(back)}>
        {unlocked ? "Arena" : "Mapa"}
      </button>
      <span className="topbar-title">Arena strażników</span>
      <span className="stat-chip xp-chip" data-testid="arena-level">Ranga {done + 1}</span>
    </header>
    <main className="arena-main">
      {!saved && <p role="alert" className="py-error">Nie udało się zapisać walki. Skopiuj kod przed wyjściem.</p>}
      {!unlocked ? <>
        <div className="arena-intro">
          <div className="arena-kicker">PyQuest 1.3 · Arena</div>
          <h1>{done === bosses.length ? "Mistrz pieczęci" : "Próba sześciu strażników"}</h1>
          <p>Każdy strażnik ma dwie pieczęcie. Otwórz je kodem Pythona, by zdobyć nagrodę i odblokować kolejny pojedynek.</p>
          <div className="arena-progress" aria-label={`Pokonano ${done} z ${bosses.length}`}>
            {bosses.map((b, i) => <i key={b.id} className={i < done ? "filled" : ""} />)}
            <b>{done}/{bosses.length}</b>
          </div>
        </div>
        {bossId && <p role="status">Wybierz odblokowanego strażnika.</p>}
        <section className="arena-list" aria-label="Strażnicy">
          {bosses.map((b, i) => {
            const locked = !isUnlocked(state, b.id);
            const playing = state.fights[b.id]?.status === "playing";
            return <button className="arena-entry" key={b.id} disabled={locked}
              data-current={i === done} data-testid={`boss-${b.id}`} onClick={() => enter(b.id)}>
              <div className="arena-portrait"><Guardian id={b.id} size={60} /></div>
              <span><small>{curriculum[i].title}</small>
                <strong>{b.name}</strong>
                <small>{playing ? `Wznów · faza ${state.fights[b.id].phase + 1}/2`
                  : locked ? `Najpierw pokonaj · ${bosses[i - 1].name}`
                  : i < done ? "Pokonany · Zagraj ponownie" : "Rozpocznij pojedynek"}</small></span>
              {locked ? <LockKeyhole size={17} /> : i < done ? <Check size={19} /> : <Sparkles size={20} />}
            </button>;
          })}
        </section>
        <section className="arena-pack">
          <h2>Ekwipunek i zdolności</h2>
          <p>{loot.length ? "Wybierz jeden talizman na nowe walki. Każdej zdolności możesz użyć raz na pojedynek." :
            "Pokonaj pierwszego strażnika, żeby zdobyć Rubin życia."}</p>
          {loot.map(r => <Treasure key={r.id} reward={r} state={state} change={change} />)}
        </section>
        <p className="arena-foot">Ranga, wyposażenie i kod są zapisywane lokalnie dla tej postaci. Arena nie zmienia XP ani serc kampanii.</p>
      </> : fight && phase ? <>
        <div className="arena-encounter">
          <div className="arena-portrait"><Guardian id={boss.id} size={96} /></div>
          <div>
            <div className="arena-kicker">{curriculum[index].title}</div>
            <h1>{boss.name}</h1>
            <div className="arena-seals" aria-label="Otwarte pieczęcie">
              {[0, 1].map(n => <i key={n} className={won || fight.phase > n ? "filled" : ""} />)}
              <span>{won ? 2 : fight.phase}/2</span>
            </div>
          </div>
        </div>
        {fight.status === "playing" ? <>
          <div className="arena-vitals">
            <div className="arena-hearts" data-testid="arena-hp">
              {Array.from({ length: maxHearts(fight.trinket) }, (_, n) =>
                <Heart key={n} size={19} aria-hidden fill={n < fight.hp ? "currentColor" : "none"} />)}
              {fight.hp}/{maxHearts(fight.trinket)}
            </div>
            {fight.shield && <span className="arena-shield"><Shield size={16}/>Tarcza</span>}
            <span>{rewards.find(r => r.id === fight.trinket)?.name ?? "Bez talizmanu"}</span>
          </div>
          {skills.length > 0 && <div className="arena-skills">
            {skills.map(r => <button key={r.id} className="arena-small" title={r.description}
              data-testid={`skill-${r.id}`} disabled={!canUseSkill(state, boss.id, r.id)}
              onClick={() => {
                change(s => activate(s, boss.id, r.id));
                setNotice(r.id === "heal" ? "Odnowa przywróciła jedno serce." : "Tarcza osłoni Cię przed kolejnym błędem.");
              }}>{r.icon} {r.name} · {fight.used.includes(r.id) ? "0" : "1"}</button>)}
          </div>}
          <div className="arena-puzzle" key={fight.phase}>
            <p className="arena-story">{boss.story}</p>
            <div className="arena-kicker" data-testid="arena-phase">Faza {fight.phase + 1}/2 · {phase.checks.length} {phase.checks.length === 1 ? "test" : phase.checks.length < 5 ? "testy" : "testów"}</div>
            <h2>{phase.title}</h2>
            <p>{phase.prompt}</p>
            <details><summary>Wskazówka</summary>{phase.hint}</details>
          </div>
          {notice && <p role="status" className="arena-message">{notice}</p>}
          <p className="arena-foot">„Uruchom” pozwala ćwiczyć. Błąd po wybraniu „Zatwierdź” kosztuje jedno serce.</p>
          <PythonPanel key={`${boss.id}-${fight.phase}`}
            initialCode={state.drafts[boss.id]?.[fight.phase] ?? phase.starter}
            starter={phase.starter} checks={phase.checks}
            onCodeChange={code => change(s => setDraft(s, boss.id, fight.phase, code))}
            onSubmit={(_output, passed) => submit(passed)} />
        </> : <section className="arena-end" data-testid={won ? "arena-win" : "arena-loss"}>
          <div className="arena-kicker">{won ? "Otwarto obie pieczęcie" : "Brak serc"}</div>
          <h2>{won ? (next ? "Zwycięstwo!" : "Mistrz pieczęci!") : "Spróbuj ponownie"}</h2>
          {won ? <>
            <p>{!next ? "Pokonano wszystkich sześciu strażników. Możesz powtórzyć walki z nowym wyposażeniem." :
              `Kolejny strażnik czeka na Ciebie. ${next.name} sprawdzi, jak radzisz sobie z kodem.`}</p>
            <Treasure reward={prize} state={state} change={change} />
            {next && <button className="btn-primary" data-testid="next-boss" onClick={() => enter(next.id)}>
              {state.fights[next.id]?.status === "playing" ? "Wznów walkę" : "Kolejny strażnik"}
            </button>}
          </> : <>
            <p>Twoje rozwiązania zostały w edytorze. Zacznij od pierwszej pieczęci z kompletem serc.</p>
            <details><summary>Podpowiedź · {phase.title}</summary>{phase.hint}</details>
            <button className="btn-primary" data-testid="retry-boss" onClick={() => {setNotice(""); enter(boss.id);}}>
              Spróbuj ponownie
            </button>
          </>}
          <button className="arena-small" onClick={() => navigate("/arena")}>Wróć na arenę</button>
        </section>}
      </> : <p role="status">Przygotowuję pojedynek…</p>}
    </main>
  </div>;
}
