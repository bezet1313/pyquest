import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, ChevronDown, Compass, ScrollText } from "lucide-react";
import { adjacent, atPortal, near, type Adventure, zoneName } from "./adventure";
import { maps } from "./maps";
import { counter } from "./console";
import { camcheePhase, items } from "./rules";

type Props = { state: Adventure; insert: (code: string) => void };
type Example = [string, string];

const steps = [
  ["west", "Zachód", ArrowLeft], ["north", "Północ", ArrowUp],
  ["south", "Południe", ArrowDown], ["east", "Wschód", ArrowRight],
] as const;
const types = [["int", "7"], ["str", '"iskra"'], ["float", "2.5"], ["bool", "True"]];

export function goal(s: Adventure) {
  if (s.enemy?.id === "camchee") {
    const n = camcheePhase(s.enemy);
    return "Camchee · " + n + "/3 · " + ["Rozbij zaklęcie", "Odbij klątwę kontrą", "Zamknij szczelinę kontrą"][n - 1];
  }
  if (s.enemy) return s.enemy.id === "guardian" ? "Przełam cztery pieczęcie" : "Dobierz typ do podatności";
  if (s.removed.includes("camchee")) return "Camchee pokonany · PyLandia ocalona";
  if (atPortal(s)) return "Wejdź do portalu Camchee przez enter()";
  if (s.zone === "keep" && s.removed.includes("keeper")) return "Wróć do portalu na polu (8, 2)";
  if (s.zone === "valley") return near(s, "entrance") ? "Otwórz bramę twierdzy" : "Dotrzyj do bramy na polu (8, 3)";
  return s.removed.includes("guard") ? "Stań na polu Strażnika (8, 2)" : "Pokonaj Golema na polu (8, 5)";
}

function shortcuts(s: Adventure): Example[] {
  const hints: Example[] = [];
  if (s.enemy) return [["Kontra", 'moc = 7\n' + counter], ["Obrona", "defend()"],
    ["Mikstura", "use_potion()"], ["Odwrót", "flee()"]];
  if (s.drop && s.zone === s.drop.zone && adjacent(s, s.drop)) hints.push(["Złoto", "recover()"]);
  if (atPortal(s)) hints.push(["Portal Camchee", "enter()"]);
  if (near(s, "entrance")) hints.push(["Wejdź", "enter()"]);
  if (near(s, "exit")) hints.push(["Wyjdź", "enter()"]);
  if (near(s, "npc")) hints.push(["Rozmowa", "talk()"]);
  if (near(s, "herb")) hints.push(["Zbierz", "collect()"]);
  if (near(s, "chest")) hints.push(["Otwórz", "open_chest()"]);
  if (s.herbs) hints.push(["Uwarz", 'craft("potion")']);
  if (near(s, "camp")) {
    if (!s.hero.skills.includes("insight") && s.hero.points) hints.push(["Przeczucie", 'learn("insight")']);
    if (!s.hero.equipment.armor) hints.push(["Płaszcz", 'equip("robe")']);
    hints.push(["Odpocznij", "rest()"]);
  }
  if (s.x === 8 && s.zone === "valley" && s.y > 3) hints.push(["Do bramy", 'move("north", ' + (s.y - 3) + ')']);
  if (s.x === 8 && s.zone === "keep") {
    const target = s.removed.includes("guard") ? 2 : 5;
    if (s.y > target && !s.removed.includes("keeper")) hints.push([target === 5 ? "Golem" : "Strażnik", 'move("north", ' + (s.y - target) + ')']);
    if (s.y > 3 && s.removed.includes("keeper") && !s.removed.includes("camchee")) hints.push(["Do portalu", 'move("north", ' + (s.y - 2) + ')']);
    if (s.y < 9) hints.push(["Do wyjścia", 'move("south", ' + (9 - s.y) + ')']);
  }
  if (!hints.length) hints.push(["Skanuj", "scan()"], ["Mikstura", "use_potion()"]);
  return hints;
}

export function Examples({state: s, insert, code}: Props & { code: string }) {
  const [distance, setDistance] = useState(1);
  const isCounter = code.endsWith("\n" + counter);
  return <section className="q-examples" aria-label="Wstaw przykład do edytora">
    {s.enemy ? <div className="q-row q-types">{types.map(([label, value]) =>
      <button key={label} onClick={() => insert('moc = ' + value + '\n' + (isCounter ? counter : 'attack(moc)'))}>
        <b>{label}</b> {value}
      </button>)}</div> :
      <div className="q-row q-dir">
        {steps.map(([dir, label, Icon]) => <button key={dir} aria-label={label} title={label}
          onClick={() => insert('move("' + dir + '", ' + distance + ')')}><Icon size={19}/></button>)}
        <select value={distance} aria-label="Liczba kroków" onChange={e => setDistance(Number(e.target.value))}>
          {Array.from({length: 15}, (_, i) => <option key={i} value={i+1}>× {i + 1}</option>)}
        </select>
      </div>}
    {isCounter && <small>Wybierz typ powyżej, aby zmienić moc kontry.</small>}
    <div className="q-row">{shortcuts(s).map(([label, code]) => <button key={label} title={code}
      onClick={() => insert(code)}>{label}</button>)}</div>
    {!s.enemy && near(s, "shop") && <div className="q-shop">
      <b>Kram · {s.hero.gold} złota</b>
      {items.filter(i => i.price).map(i => <button key={i.id} disabled={s.hero.inventory.includes(i.id)}
        onClick={() => insert('buy("' + i.id + '")')}>{i.name} · {i.price} zł
        <small>{Object.entries(i.bonus).map(([k,v]) => k + " +" + v).join(" · ")}</small></button>)}
      <button onClick={() => insert('buy("potion")')}>Mikstura · 6 zł</button>
    </div>}
  </section>;
}

const lessons: [string, string, string][] = [
  ["Pierwszy ruch", "move przyjmuje kierunek jako tekst i liczbę kroków jako int. Zmienna pamięta wartość do końca programu. Przy ognisku ten kod prowadzi do bramy.", 'kroki = 5\nmove("north", kroki)'],
  ["Pętla while", "Dopóki droga na północ jest wolna, wykonuj krok. Spotkanie z wrogiem przerywa marsz.", 'while path_clear("north"):\n    move("north")'],
  ["Zmienne i typy", "Python odróżnia liczby, tekst i prawdę logiczną. Zmień wartość i odczytaj wynik w dzienniku.", 'for moc in [7, "7", 7.0, True]:\n    print(moc, type(moc).__name__)'],
  ["Walka na typy", "Siła zależy od statystyk. O skuteczności decyduje typ zmiennej. Atak na podatność zadaje podwójne obrażenia. Strażnik przepuszcza tylko jeden typ na każdą pieczęć.", 'moc = "światło"\nattack(moc)'],
  ["Kontra z if", "Jeżeli cios idzie z góry, odskocz do tyłu. Przy ciosie bocznym odskocz w lewo. Dopasuj moc do podatności. Trafiona kontra chroni przed obrażeniami.", 'moc = 7\n' + counter],
  ["Konwersja i try", "Tekst można zamienić na liczbę. Jeżeli int() dostanie niewłaściwy napis, ValueError pozwala wybrać obronę.", 'runa = "12"\ntry:\n    moc = int(runa)\nexcept ValueError:\n    defend()\nelse:\n    attack(moc)'],
  ["Własne funkcje", "W zakładce Funkcje możesz zmienić lub dopisać definicje. Wstępnie zapisaliśmy tam funkcję kontra. Przekaż jej wybraną wartość.", 'kontra("iskra")'],
  ["Leczenie", "Zmienna player przechowuje stan na początku tury. W walce użycie mikstury zużywa turę.", 'if player.hp < player.max_hp:\n    use_potion()'],
];

export function Guide({state: s, insert}: Props) {
  const side = s.errand === "done" ? "Receptura przekazana" : s.brewed ? "Zanieś przepis Mirze" :
    s.errand === "new" ? "Porozmawiaj z Mirą na polu (6, 8)" : s.herbs ? "Uwarz miksturę" : "Zbierz zioła na polu (13, 8)";
  return <div className="q-guide">
    <h2><ScrollText/>Dziennik wyprawy</h2>
    <p>Camchee rozerwał granicę między światami i sprowadził monstra do PyLandii. Pod tronem Strażnika Typów ukrył portal. Złam pieczęcie twierdzy i zamknij szczelinę.</p>
    <p><b>Pieczęcie twierdzy</b> · {goal(s)}</p>
    <p><b>Zadanie Miry</b> · {side}</p>
    {s.drop && <p>Odzyskaj {s.drop.gold} złota w miejscu porażki. {zoneName[s.drop.zone]} ({s.drop.x}, {s.drop.y}). Użyj recover().</p>}
    <h2><Compass/>{zoneName[s.zone]}</h2>
    <p>Współrzędne liczymy od lewego górnego rogu. X rośnie w prawo, Y w dół. Podejdź do obiektu na jedno pole. Na polu przeciwnika rozpocznie się walka. W wysokiej trawie czyhają Cienie.</p>
    <div className="q-points">{maps[s.zone].points.map(p => <div key={p.id}>
      <span>{p.id === "keeper" && s.removed.includes("keeper")
        ? (s.removed.includes("camchee") ? "✓ Camchee" : "Portal Camchee")
        : (s.removed.includes(p.id) ? "✓ " : "") + p.name}</span><code>{p.x}, {p.y}</code></div>)}</div>
    <h2><BookOpen/>Księga Pythona</h2>
    <p>Rozwiń temat i wstaw kod do edytora. Jedna tura pozwala na maksymalnie 40 kroków albo jedną akcję w walce. Błąd Pythona nie zabiera HP ani tury.</p>
    <details>
      <summary>Camchee i czas odnowienia<ChevronDown size={16}/></summary>
      <p>W pierwszej fazie traf w słaby punkt. W dwóch kolejnych wykonaj unik i kontrę, używając typu wskazanego przez podatność. Cios z góry wymaga uniku w tył, a boczny w lewo.</p>
      <p>Umiejętności uruchamiają się automatycznie po spełnieniu warunku. Licznik spada po każdej rozegranej turze walki. Ognisko odnowi wszystkie zdolności. Przeczucie zużywa się już przy ostrzeżeniu.</p>
      <pre>{'print(player.cooldowns.get("insight", 0))'}</pre>
    </details>
    {lessons.map(([label, description, code], i) => <details key={label} open={i === 0}>
      <summary>{label}<ChevronDown size={16}/></summary><p>{description}</p><pre>{code}</pre>
      <button onClick={() => insert(code)}>Wstaw do edytora</button>
    </details>)}
    <details><summary>Spis komend<ChevronDown size={16}/></summary>
      <pre>{`move("north", 2)
# north, south, east, west
path_clear("west")
scan()             # współrzędne
enter()            # brama / wyjście
talk()             # Mira
rest()             # ognisko
collect()          # zbierz zioła
craft("potion")    # uwarz miksturę
buy("potion")      # kram
use_potion()
open_chest()
recover()          # sakiewka
equip("robe")
learn("insight")
attack(7)
defend()
dodge("left")
counterattack(True)
flee()
print(player.hp, player.herbs)
print(enemy.weak, enemy.resist)
print(enemy.attack_direction)`}</pre>
    </details>
  </div>;
}
