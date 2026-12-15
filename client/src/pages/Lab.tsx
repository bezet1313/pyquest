import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { PlayerStatus, usePlayer } from "@/components/PlayerStatus";
import { PythonPanel } from "@/components/PythonPanel";
import { curriculum, getLessonById } from "@/data/curriculum";
import { missions } from "@/data/practice";
import { completedMissions, loadProgram, passMission, saveProgram } from "@/lib/player";

const scratch = `# Zmień liczbę i uruchom program
monety = 3
for i in range(monety):
    print("Złota moneta", i + 1)`;
const lessons = curriculum.flatMap(c => c.lessons);

export default function Lab() {
  const { lessonId } = useParams<{ lessonId?: string }>();
  const { data: player, error, refetch } = usePlayer();
  if (!player) return <PlayerStatus error={error} retry={refetch} />;
  const id = getLessonById(lessonId ?? "")?.lesson.id ?? "scratch";
  const found = getLessonById(id);
  const previous = found && found.chapter.lessons[found.chapter.lessons.indexOf(found.lesson) - 1];
  const unlocked = !previous || JSON.parse(player.completedLessons).includes(previous.id);
  return <Workbench key={`${player.id}/${id}`} playerId={player.id} id={id} unlocked={unlocked} />;
}

function Workbench({ playerId, id, unlocked }: { playerId: number; id: string; unlocked: boolean }) {
  const [, navigate] = useLocation();
  const [done, setDone] = useState(() => completedMissions(playerId));
  const mission = missions[id];
  const starter = mission?.starter ?? scratch;
  const [initialCode] = useState(() => loadProgram(playerId, id) ?? starter);
  const index = lessons.findIndex(lesson => lesson.id === id);
  const next = lessons[index + 1];
  const found = getLessonById(id);
  const [saved, setSaved] = useState(true);
  useEffect(() => window.scrollTo({ top: 0, behavior: "instant" }), []);

  function select(target: string) {
    navigate(target === "scratch" ? "/lab" : `/lab/${target}`);
  }
  return <div className="app-shell lab-shell">
    <header className="topbar">
      <button className="back-btn" onClick={() => navigate("/")}>← Mapa</button>
      <span className="topbar-title">Pracownia Pythona</span>
      <span className="stat-chip xp-chip" aria-label="Zaliczone misje">{done.length}/{lessons.length}</span>
    </header>
    <main className="lab-main">
      <label className="lab-select">Wybierz ćwiczenie
        <select value={id} data-testid="select-mission" onChange={event => select(event.target.value)}>
          <option value="scratch">Własny kod</option>
          {curriculum.map(chapter => <optgroup key={chapter.id} label={chapter.title}>
            {chapter.lessons.map(lesson => <option value={lesson.id} key={lesson.id}>
              {done.includes(lesson.id) ? "✓ " : ""}{lesson.title} · {missions[lesson.id].title}
            </option>)}
          </optgroup>)}
        </select>
      </label>
      <section className="lab-intro">
        <div className="lab-eyebrow">{mission ? `Misja ${index + 1} · ${lessons[index].title}` : "Trening bez utraty serc"}</div>
        <h1>{mission?.title ?? "Własny kod"}</h1>
        <p>{mission?.prompt ?? "Wypróbuj własny pomysł albo zmień przykład. Każde uruchomienie zaczyna się z pustą pamięcią."}</p>
        {mission && <details><summary>Wskazówka</summary><p>{mission.hint}</p></details>}
        {done.includes(id) && <strong className="py-pass" data-testid="mission-done">✓ Misja zaliczona</strong>}
      </section>
      <PythonPanel initialCode={initialCode} starter={starter} checks={mission?.checks}
        onCodeChange={code => {
          setSaved(saveProgram(playerId, id, code));
        }}
        onPass={() => {
          if (!passMission(playerId, id)) setSaved(false);
          if (!done.includes(id)) setDone([...done, id]);
        }}
      />
      {mission && <details className="lab-solution">
        <summary>Przykładowe rozwiązanie</summary>
        <pre>{mission.exampleSolution}</pre>
      </details>}
      <p className="lab-note" role="status">{saved ?
        "Kod i zaliczenia misji są zapisywane w tej przeglądarce. Trening nie zmienia XP ani serc." :
        "Nie udało się zapisać ćwiczenia. Skopiuj kod przed wyjściem."}</p>
      <div className="lab-navigation">
        {found && <button className="lab-link"
          onClick={() => navigate(unlocked ? `/lesson/${id}` : `/chapter/${found.chapter.id}`)}>
          ← {unlocked ? "Do lekcji" : "Do rozdziału"}
        </button>}
        {next && <button className="lab-link" onClick={() => select(next.id)}>
          {mission ? "Następna misja" : "Pierwsza misja"} →
        </button>}
      </div>
    </main>
  </div>;
}
