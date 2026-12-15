import {
  ArrowRight, Check, ChevronRight, Clock3, Cog, Coins, Diamond, Eye, FlaskConical, Gem, Heart,
  Hourglass, Lock, Shield, ShieldCheck, Shirt, Sparkles, Star, Swords, WandSparkles,
} from "lucide-react";
import {
  cooldown, items, LEVEL_CAP, potionHeal, skills, stats, xpNeeded,
  type Hero, type Item, type Stats,
} from "./rules";
import "./pack.css";

type Props = { hero: Hero; insert: (code: string) => void };
type Stat = keyof Stats;

const labels: Record<Stat, string> = {
  maxHp: "Max HP", attack: "Atak", defense: "Obrona", strength: "Siła", dexterity: "Zręczność",
  intelligence: "Inteligencja", endurance: "Wytrzymałość", luck: "Szczęście", resistance: "Odporność",
};

const slots = [
  { id: "focus", name: "Artefakt", Icon: Gem },
  { id: "armor", name: "Pancerz", Icon: Shirt },
  { id: "charm", name: "Talizman", Icon: Star },
] as const;

const paths = [
  { name: "Strażnik", Icon: ShieldCheck, color: "#7adbf3" },
  { name: "Wojownik", Icon: Swords, color: "#ffac8a" },
  { name: "Mag", Icon: WandSparkles, color: "#c5a5ff" },
  { name: "Inżynier", Icon: Cog, color: "#8ce3a2" },
];

function Command({ code }: { code: string }) {
  return <code className="qpack-command">{code} <ArrowRight size={14} aria-hidden /></code>;
}

function turns(n: number) {
  return `${n} ${n === 1 ? "tura" : n < 5 ? "tury" : "tur"}`;
}

function Readiness({ remaining }: { remaining: number }) {
  return remaining > 0
    ? <span className="qpack-waiting">Jeszcze {turns(remaining)}</span>
    : <span className="qpack-active">Gotowa</span>;
}

function Character({ hero }: { hero: Hero }) {
  const values = stats(hero);
  const attributes: Stat[] = ["strength", "dexterity", "intelligence", "endurance", "luck", "resistance"];
  const modifiers = skills.filter(s => ["might", "focus", "armor"].includes(s.id) && hero.skills.includes(s.id));
  return (
    <section className="qpack-panel" aria-label="Statystyki postaci">
      <div className="qpack-heading">
        <h3>Poziom {hero.level}</h3>
        <span>{hero.level === LEVEL_CAP ? "Maksymalny poziom" : `${hero.xp}/${xpNeeded(hero.level)} XP`}</span>
        <b><Coins size={16} aria-hidden /> {hero.gold} złota</b>
      </div>
      <dl className="qpack-combat">
        <div><dt><Heart size={15} aria-hidden /> HP</dt><dd>{hero.hp}/{values.maxHp}</dd></div>
        <div><dt><Swords size={15} aria-hidden /> Atak</dt><dd>{values.attack}</dd></div>
        <div><dt><Shield size={15} aria-hidden /> Obrona</dt><dd>{values.defense}</dd></div>
      </dl>
      <dl className="qpack-attributes">
        {attributes.map(key => <div key={key}><dt>{labels[key]}</dt><dd>{values[key]}</dd></div>)}
      </dl>
      {modifiers.length > 0 && (
        <div className="qpack-modifiers">
          Statystyki obejmują premie z gotowych umiejętności.
          {modifiers.map(skill => (
            <div key={skill.id}>{skill.name} <Readiness remaining={cooldown(hero, skill.id)} /></div>
          ))}
        </div>
      )}
      <details>
        <summary><ChevronRight size={16} aria-hidden /> Jak działają atrybuty?</summary>
        Siła zwiększa atak, a wytrzymałość daje dodatkowe HP.
        Zręczność wzmacnia kontrę, a inteligencja ataki typami <code>str</code>, <code>float</code> i <code>bool</code>.
        Szczęście zwiększa obrażenia co trzecią turę. Odporność osłabia ciosy Cienia Logiki i bossów.
      </details>
    </section>
  );
}

function Gear({ item }: { item: Item }) {
  const slot = slots.find(s => s.id === item.slot)!;
  return (
    <>
      <slot.Icon size={21} aria-hidden />
      <span className="qpack-copy">
        <small>{slot.name}</small>
        <strong>{item.name}</strong>
        <span className="qpack-bonus">
          {Object.entries(item.bonus).map(([key, n]) => (
            <span key={key}>{labels[key as Stat]} {n > 0 ? "+" : ""}{n}</span>
          ))}
        </span>
        {item.description}
      </span>
    </>
  );
}

function Swap({ hero, item, old }: { hero: Hero; item: Item; old: Item }) {
  const before = stats(hero);
  const after = stats({ ...hero, equipment: { ...hero.equipment, [item.slot]: item.id } });
  const changed = (Object.keys(labels) as Stat[]).filter(key => before[key] !== after[key]);
  return (
    <>
      <span>{old.name} wróci do plecaka.</span>
      <span className="qpack-bonus" aria-label="Zmiany po założeniu">
        {changed.map(key => (
          <span key={key} className={after[key] < before[key] ? "qpack-loss" : ""}>
            {labels[key]} {before[key]} → {after[key]}
          </span>
        ))}
      </span>
      {hero.hp > after.maxHp && <span className="qpack-loss">Po zmianie zostanie Ci {after.maxHp} HP.</span>}
    </>
  );
}

export function Inventory({ hero, insert }: Props) {
  const spare = items.filter(i => hero.inventory.includes(i.id) && hero.equipment[i.slot] !== i.id);
  const heal = Math.min(potionHeal(hero), stats(hero).maxHp - hero.hp);
  return (
    <section className="qpack" aria-label="Ekwipunek">
      <Character hero={hero} />
      <button className="qpack-row" type="button" disabled={!hero.potions || !heal}
        onClick={() => insert("use_potion()")} data-testid="quest-potion">
        <FlaskConical size={21} aria-hidden />
        <span className="qpack-copy">
          <strong>Mikstury × {hero.potions}</strong>
          {!hero.potions ? "Brak mikstur" : !heal ? "Pełne zdrowie" : `Przywróci ${heal} HP.`}
          {hero.potions > 0 && heal > 0 && <Command code="use_potion()" />}
        </span>
      </button>
      <h3>Założone przedmioty</h3>
      <div className="qpack-grid">
        {slots.map(({ id, name, Icon }) => {
          const item = items.find(i => i.id === hero.equipment[id]);
          return (
            <div className="qpack-row" key={id}>
              {item ? <Gear item={item} /> : <><Icon size={21} aria-hidden /> {name} · wolne miejsce</>}
            </div>
          );
        })}
      </div>
      <h3>W plecaku · {spare.length}</h3>
      {spare.length ? (
        <>
          <p>Wybierz przedmiot i uruchom kod, żeby go założyć.</p>
          <div className="qpack-grid">
            {spare.map(item => {
              const old = items.find(i => i.id === hero.equipment[item.slot]);
              const code = `equip("${item.id}")`;
              return (
                <button className="qpack-row" key={item.id} type="button" data-testid={`quest-equip-${item.id}`}
                  onClick={() => insert(code)}>
                  <Gear item={item} />
                  <span className="qpack-copy qpack-action">
                    {old && <Swap hero={hero} item={item} old={old} />}
                    <Command code={code} />
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : <p>Dodatkowe przedmioty znajdziesz w skrzyniach i u kupca.</p>}
    </section>
  );
}

export function SkillTree({ hero, insert }: Props) {
  return (
    <section className="qpack" aria-label="Drzewko umiejętności">
      <div className="qpack-panel">
        <div className="qpack-heading">
          <h3>Umiejętności</h3>
          <b><Sparkles size={16} aria-hidden /> {hero.points} pkt</b>
        </div>
        <p>Każdy awans daje 1 punkt. Wybierz umiejętność i uruchom kod, by go wydać. Możesz łączyć ścieżki.</p>
        <p className="qpack-timing">
          Czas odnowy liczy się w turach walki, także w kolejnych pojedynkach.
          Przeczucie zaczyna się odnawiać po ostrzeżeniu. Przy ognisku <code>rest()</code> odnawia wszystkie umiejętności.
        </p>
      </div>
      <div className="qpack-grid">
        {paths.map(({ name, Icon, color }) => {
          const branch = skills.filter(s => s.path === name);
          const learned = branch.filter(s => hero.skills.includes(s.id)).length;
          return (
            <section key={name} className="qpack-panel">
              <h3 className="qpack-path" style={{ color }}>
                <Icon size={18} aria-hidden /> {name} <span>{learned}/{branch.length}</span>
              </h3>
              <ol>
                {branch.map(skill => {
                  const known = hero.skills.includes(skill.id);
                  const missing = skills.find(s => s.id === skill.requires && !hero.skills.includes(s.id));
                  const ready = !known && !missing && hero.points > 0;
                  const rescue = skill.id === "insight";
                  const remaining = known ? cooldown(hero, skill.id) : 0;
                  const Node = remaining ? Hourglass : known ? Check : rescue ? Eye : ready ? Diamond : Lock;
                  const code = `learn("${skill.id}")`;
                  return (
                    <li key={skill.id} className={known ? "qpack-known" : ready ? "qpack-ready" : ""}>
                      <button type="button" onClick={() => insert(code)} disabled={!ready}
                        data-testid={`quest-learn-${skill.id}`}>
                        <span className={remaining ? "qpack-node qpack-cooling" : "qpack-node"}><Node size={16} aria-hidden /></span>
                        <span className="qpack-copy">
                          {rescue && <small>Koło ratunkowe</small>}
                          <strong>{skill.name}</strong>
                          {skill.description}
                          <span className="qpack-duration"><Clock3 size={13} aria-hidden /> Odnowa · {turns(skill.cooldown)}</span>
                          {known ? <Readiness remaining={remaining} /> : ready ? <Command code={code} /> :
                            <span className="qpack-state">
                              {missing ? `Wymaga umiejętności „${missing.name}”` : "Potrzebujesz 1 pkt"}
                            </span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </section>
  );
}
