import { Fragment, useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PythonPanel } from "@/components/PythonPanel";
import { QuestionCard } from "@/components/Questions";
import { PlayerStatus, usePlayer } from "@/components/PlayerStatus";
import { getLessonById, type Lesson as LessonData, type Chapter, type Question } from "@/data/curriculum";
import { api } from "@/lib/api";
import type { Player } from "@shared/schema";
import { finishDraft, loadDraft, newDraft, saveDraft, setLastLesson, type Draft } from "@/lib/player";
import { MAX_HP, isCorrect, requiredHits, perfectBonus, type Answer } from "@shared/game";

const labels = {
  quiz: "⚔ Walka — wybierz odpowiedź",
  fill: "📜 Runy — uzupełnij kod",
  order: "🗺 Mapa — ułóż linie",
  code: "🔮 Kuźnia — napisz kod",
};

function Theory({ text }: { text: string }) {
  // The course contains bold text, inline code and fenced Python blocks.
  return <div className="theory-text">{text.split("```").map((block, i) =>
    i % 2 ? <pre key={i} className="theory-pre"><code>{block.trim()}</code></pre> :
    <Fragment key={i}>{block.split(/(\*\*.+?\*\*|`[^`]+`)/g).map((part, j) => {
      if (part.startsWith("**")) return <strong key={j}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("`")) return <code key={j}>{part.slice(1, -1)}</code>;
      return part;
    })}</Fragment>
  )}</div>;
}

function answerText(q: Question, answer: Answer) {
  if (Array.isArray(answer)) return answer.map(id => q.orderLines![id]).join("\n");
  if (typeof answer !== "string") return answer.failed ? "Błąd lub zbyt długi wynik programu" : answer.stdout || "(brak wyniku)";
  if (q.type === "quiz") return q.options?.find(o => o.id === answer)?.text;
  if (q.type === "fill") return q.fillTemplate?.replace("_____", () => answer);
  return answer;
}

export default function Lesson() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [, navigate] = useLocation();
  const { data: player, error, refetch } = usePlayer();
  const found = getLessonById(lessonId ?? "");
  if (!player) return <PlayerStatus error={error} retry={refetch} />;
  if (!found) return <main className="error-screen">
    <p>Nie znaleziono sali.</p>
    <button className="btn-primary" onClick={() => navigate("/")}>Wróć do mapy</button>
  </main>;

  const { chapter, lesson } = found;
  const previous = chapter.lessons[chapter.lessons.indexOf(lesson) - 1];
  if (previous && !JSON.parse(player.completedLessons).includes(previous.id)) {
    return <main className="error-screen">
      <p>Najpierw ukończ salę „{previous.title}”.</p>
      <button className="btn-primary" onClick={() => navigate(`/chapter/${chapter.id}`)}>Wróć do rozdziału</button>
    </main>;
  }
  return <LessonSession key={`${player.id}/${lesson.id}`} playerId={player.id} chapter={chapter} lesson={lesson} />;
}

function LessonSession({ playerId, chapter, lesson }: {
  playerId: number;
  chapter: Chapter;
  lesson: LessonData;
}) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(() => loadDraft(playerId, lesson.id));
  const [editing, setEditing] = useState(false);
  const practice = <button className="lab-link" data-testid="button-mission"
    onClick={() => navigate(`/lab/${lesson.id}`)}>Ćwicz w pracowni Pythona →</button>;
  const { questions } = lesson;
  const total = questions.reduce((n, q) => n + q.xp, 0);
  const maxXp = total + perfectBonus(total);
  const answers = draft?.answers ?? [];
  const mistakes = answers.flatMap((answer, i) => isCorrect(questions[i], answer) ? [] : [i]);
  const hp = MAX_HP - mistakes.length;
  const finished = hp <= 0 || answers.length === questions.length;
  const current = questions[answers.length];
  const next = chapter.lessons[chapter.lessons.indexOf(lesson) + 1];
  const chapterPath = `/chapter/${chapter.id}`;
  const requirements = `Wymagane trafienia: ${requiredHits(questions.length)} z ${questions.length}` +
    (questions.some(q => q.type === "code") ? ", w tym poprawny kod." : ".");

  useEffect(() => {
    setLastLesson(lesson.id, chapter.id);
    window.scrollTo(0, 0);
  }, [lesson.id, chapter.id]);

  const save = useMutation({
    mutationFn: (attempt: Draft) => api.saveProgress(attempt),
    onSuccess: (receipt, attempt) => {
      finishDraft(attempt);
      // A confirmed pass also unlocks the next lesson if the profile refresh fails.
      qc.setQueryData<Player>(["/api/players", playerId], previous => {
        if (!previous) return previous;
        const ids = new Set<string>(JSON.parse(previous.completedLessons));
        if (receipt.completed) ids.add(lesson.id);
        const { totalXp, level, dailyCount, streak } = receipt;
        return { ...previous, totalXp, level, dailyCount, streak, completedLessons: JSON.stringify([...ids]) };
      });
      void Promise.all([
        qc.invalidateQueries({ queryKey: ["/api/players"] }),
        qc.invalidateQueries({ queryKey: ["/api/progress", playerId] }),
      ]);
    },
  });
  const result = save.data;

  function update(nextDraft: Draft) {
    saveDraft(nextDraft);
    setDraft(nextDraft);
  }
  function start() {
    save.reset();
    setLastLesson(lesson.id, chapter.id);
    update(newDraft(playerId, lesson.id));
  }
  function answer(value: Answer) {
    if (!draft || finished) return;
    const updated = { ...draft, code: undefined, answers: [...answers, value] };
    update(updated);
    if (updated.answers.length === questions.length || (hp === 1 && !isCorrect(current, value))) {
      save.mutate(updated);
    }
  }

  return (
    <div className="app-shell lesson-shell">
      <header className="topbar">
        <button className="back-btn" onClick={() => navigate(chapterPath)} data-testid="button-back">← Odwrót</button>
        <span className="topbar-title">{lesson.icon} {lesson.title}</span>
        <div className="xp-badge">do {maxXp} XP</div>
      </header>
      <main className="lesson-main">
        {!draft ? (
          <section className="theory-card">
            <div className="theory-header" style={{ background: `linear-gradient(135deg, ${chapter.color}18, transparent)` }}>
              <span className="theory-icon">{lesson.icon}</span>
              <div>
                <div className="theory-chapter">{chapter.title}</div>
                <h2>{lesson.title}</h2>
              </div>
            </div>
            <div className="theory-body">
              <Theory text={lesson.theory} />
              {lesson.codeExample && (
                editing ? <PythonPanel initialCode={lesson.codeExample} starter={lesson.codeExample} testId="input-example" /> :
                  <div className="theory-code-block">
                    <div className="code-label">📜 Zwój z przykładem</div>
                    <pre className="theory-pre"><code>{lesson.codeExample}</code></pre>
                    <button className="lab-link" data-testid="button-edit-example"
                      onClick={() => setEditing(true)}>▷ Edytuj i uruchom</button>
                  </div>
              )}
              {practice}
            </div>
            <div className="theory-footer">
              <p className="theory-questions-info">{requirements}</p>
              <button className="btn-primary" onClick={start} data-testid="button-start-questions">Do walki! ⚔</button>
            </div>
          </section>
        ) : !finished ? (
          <section className="question-card">
            <div className="question-header">
              <div className="q-progress-bar">
                <div className="q-progress-fill" style={{
                  width: `${100 * (answers.length + 1) / questions.length}%`, background: chapter.color,
                }} />
              </div>
              <div className="q-counter">
                <div className="hp-bar" aria-label={`HP: ${hp} z ${MAX_HP}`}>
                  {Array.from({ length: MAX_HP }, (_, i) =>
                    <span key={i} className={`hp-heart${i >= hp ? " lost" : ""}`}>❤</span>)}
                </div>
                <span>Pytanie {answers.length + 1}/{questions.length}</span>
                <span className="q-xp">{current.xp} XP</span>
              </div>
            </div>
            <div className="question-type-badge" style={{ color: chapter.color }}>{labels[current.type]}</div>
            <QuestionCard q={current} onAnswer={answer} initialCode={draft.code}
              onCodeChange={code => update({ ...draft, code })} />
          </section>
        ) : !result ? (
          <section className="save-status" role="status">
            {save.isPending ? <h2>Zapisuję wynik…</h2> : <>
              <h2>{save.isError ? "Nie udało się potwierdzić zapisu" : "Próba czeka na zapis"}</h2>
              <p>Wyślij ponownie te same odpowiedzi. Punkty zostaną naliczone tylko raz.</p>
              <button className="btn-primary" data-testid="button-retry-save"
                onClick={() => save.mutate(draft)}>Ponów zapis</button>
            </>}
          </section>
        ) : (
          <section className={result.completed ? "complete-card" : "fail-card"}>
            {result.completed ? <>
              {!next && <div className="chapter-complete-banner">🏆 Rozdział ukończony!</div>}
              <div className="complete-stars">{"⭐".repeat(hp)}</div>
              <h2 className="complete-title">{result.score === 100 ? "Bez błędu!" : "Sala zdobyta!"}</h2>
            </> : <>
              <h2 className="fail-title">Jeszcze jedna próba</h2>
              <p className="fail-subtitle">{requirements}</p>
            </>}
            <div className="complete-score-circle" style={{ borderColor: chapter.color }}>
              <span className="complete-pct">{result.score}%</span>
              <span className="complete-pct-label">{answers.length - mistakes.length}/{questions.length} trafień</span>
            </div>
            <div className="complete-stats">
              <div className="stat-row"><span>Przyznane XP</span><strong>+{result.awardedXp} XP</strong></div>
              <div className="stat-row"><span>Poziom {result.level}</span><strong>{result.totalXp} XP łącznie</strong></div>
              <div className="stat-row"><span>Passa</span><strong>{result.streak} {result.streak === 1 ? "dzień" : "dni"}</strong></div>
            </div>
            {result.completed && <p className="score-rule">Zdobywasz XP za poprawę rekordu. Za bezbłędną próbę przysługuje premia 25% wliczona w wynik.</p>}
            {mistakes.length > 0 && <div className="fail-wrong-list">
              <div className="fail-wrong-title">Do powtórki</div>
              {mistakes.map(i => <details className="fail-wrong-item" key={questions[i].id}>
                <summary>Pytanie {i + 1}</summary>
                <pre>{questions[i].prompt}</pre>
                <p>Twoja odpowiedź</p><pre>{answerText(questions[i], answers[i])}</pre>
                <p>{questions[i].explanation}</p>
              </details>)}
            </div>}
            {practice}
            <div className="complete-actions">
              <button className="btn-secondary" onClick={start} data-testid="button-retry">Ponów walkę</button>
              {result.completed ? (
                <button className="btn-primary" data-testid="button-next"
                  onClick={() => navigate(next ? `/lesson/${next.id}` : chapterPath)}>Dalej ⚔</button>
              ) : (
                <button className="btn-primary" data-testid="button-review" onClick={() => {
                  setLastLesson(lesson.id, chapter.id);
                  setDraft(null);
                }}>Wróć do teorii</button>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
