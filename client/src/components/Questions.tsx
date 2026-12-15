import { useEffect, useRef, useState } from "react";
import type { Question } from "@/data/curriculum";
import { isCorrect, type Answer } from "@shared/game";
import "../questions.css";

type QuestionProps = {
  q: Question;
  onAnswer: (answer: Answer) => void;
  initialCode?: string;
  onCodeChange: (code: string) => void;
};

function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function initialOrder(q: Question): number[] {
  const indices = shuffled(q.orderLines!.map((_, i) => i));
  if (indices.length > 1 && isCorrect(q, indices)) {
    [indices[0], indices[1]] = [indices[1], indices[0]];
  }
  return indices;
}

function OrderQuestion({ q, revealed, check }: {
  q: Question;
  revealed: boolean;
  check: (indices: number[]) => void;
}) {
  const [indices, setIndices] = useState(() => initialOrder(q));

  function move(from: number, to: number) {
    const next = [...indices];
    [next[from], next[to]] = [next[to], next[from]];
    setIndices(next);
  }

  return (
    <>
      <ol className="order-list">
        {indices.map((id, row) => {
          const line = q.orderLines![id];
          const state = id === q.correctOrder![row] ? "correct" : "wrong";
          return (
            <li key={id} className={`order-item ${revealed ? state : ""}`}>
              <div className="order-arrows">
                <button
                  aria-label={`Przesuń wiersz ${row + 1} w górę: ${line}`}
                  onClick={() => move(row, row - 1)}
                  disabled={revealed || row === 0}
                  className="arrow-btn"
                >▲</button>
                <button
                  aria-label={`Przesuń wiersz ${row + 1} w dół: ${line}`}
                  onClick={() => move(row, row + 1)}
                  disabled={revealed || row === indices.length - 1}
                  className="arrow-btn"
                >▼</button>
              </div>
              <code className="order-code">{line}</code>
            </li>
          );
        })}
      </ol>
      {!revealed && (
        <button className="btn-check" onClick={() => check(indices)} data-testid="button-check-order">
          ✦ Sprawdź kolejność
        </button>
      )}
    </>
  );
}

function Correction({ q }: { q: Question }) {
  switch (q.type) {
    case "quiz":
      return <code>{q.options!.find(option => option.correct)?.text}</code>;
    case "fill":
      return <code>{q.fillTemplate!.replace("_____", q.correctFill![0])}</code>;
    case "order":
      return <code>{q.correctOrder!.map(id => q.orderLines![id]).join("\n")}</code>;
    case "code":
      return <code>print({JSON.stringify(q.expectedOutput)})</code>;
  }
}

function QuestionAttempt({ q, onAnswer, initialCode, onCodeChange }: QuestionProps) {
  const [options] = useState(() => shuffled(q.options ?? []));
  const [value, setValue] = useState(q.type === "code" ? initialCode ?? q.codeTemplate ?? "" : "");
  const [answer, reveal] = useState<Answer | null>(null);
  const revealed = answer !== null;
  const correct = revealed && isCorrect(q, answer);
  const prompt = useRef<HTMLPreElement>(null);
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = revealed ? feedback.current : prompt.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [revealed]);

  const [before, after] = q.fillTemplate?.split("_____") ?? [];
  return (
    <div className="question-body">
      <pre className="prompt-code" ref={prompt} tabIndex={-1}>{q.prompt}</pre>

      {q.type === "quiz" && (
        <div className="options-grid" role="group" aria-label="Wybierz odpowiedź">
          {options.map((opt, index) => {
            const state = opt.correct ? "correct" : opt.id === answer ? "wrong" : "";
            return (
              <button
                key={opt.id}
                className={`option-btn ${revealed ? state : ""}`}
                onClick={() => reveal(opt.id)}
                disabled={revealed}
                aria-pressed={opt.id === answer}
                data-testid={`option-${opt.id}`}
              >
                <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                <span className="option-text">{opt.text}</span>
              </button>
            );
          })}
        </div>
      )}

      {q.type === "order" && <OrderQuestion q={q} revealed={revealed} check={reveal} />}

      {q.type === "fill" && (
        <div className="fill-template">
          <code className="fill-code">
            {before}
            <input
              className={`fill-input ${revealed ? (correct ? "fill-correct" : "fill-wrong") : ""}`}
              aria-label="Brakujący fragment kodu"
              value={value}
              onChange={e => setValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing && !revealed && value.trim()) {
                  reveal(value);
                }
              }}
              disabled={revealed}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="none"
              autoComplete="off"
              size={Math.max(7, Math.min(16, value.length + 1))}
              maxLength={128}
              placeholder="???"
              data-testid="input-fill"
            />
            {after}
          </code>
        </div>
      )}

      {q.type === "code" && (
        <>
          <textarea
            className="code-editor"
            aria-label="Kod Pythona"
            value={value}
            onChange={e => {
              setValue(e.target.value);
              onCodeChange(e.target.value);
            }}
            rows={5}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            maxLength={2048}
            readOnly={revealed}
            data-testid="input-code"
          />
          {q.hint && <p className="hint-text">{q.hint}</p>}
        </>
      )}

      {!revealed && (q.type === "fill" || q.type === "code") && (
        <button
          className="btn-check"
          onClick={() => reveal(value)}
          disabled={!value.trim()}
          data-testid={q.type === "fill" ? "button-check" : "button-check-code"}
        >
          ✦ Sprawdź kod
        </button>
      )}

      {revealed && (
        <div className="question-feedback" ref={feedback} tabIndex={-1}>
          <div className={`explanation ${correct ? "exp-correct" : "exp-wrong"}`}>
            <strong>{correct ? "✦ Trafienie!" : "✗ Błąd. Poprawna odpowiedź"}</strong>
            {!correct && <Correction q={q} />}
            <p>{q.explanation}</p>
          </div>
          <button
            className="btn-primary"
            onClick={() => onAnswer(answer)}
            data-testid="button-continue-question"
          >
            Dalej →
          </button>
        </div>
      )}
    </div>
  );
}

export function QuestionCard(props: QuestionProps) {
  return <QuestionAttempt key={props.q.id} {...props} />;
}
