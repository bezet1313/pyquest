import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Play, RotateCcw, Square, Terminal, XCircle } from "lucide-react";
import { executePython, type Check, type PythonResult } from "@/python/runtime";
import { PythonEditor } from "./PythonEditor";
import "../python-panel.css";

const guidance: Record<string, string> = {
  SyntaxError: "Sprawdź nawiasy, cudzysłowy i dwukropki.",
  IndentationError: "Sprawdź wcięcia. Wewnątrz bloku dodaj cztery spacje.",
  TabError: "Zastąp tabulatory czterema spacjami.",
  NameError: "Sprawdź pisownię nazwy i czy została zdefiniowana przed użyciem.",
  TypeError: "Sprawdź typy wartości i liczbę argumentów funkcji.",
  ValueError: "Sprawdź, czy podana wartość ma odpowiedni format.",
  IndexError: "Indeksy zaczynają się od zera. Sprawdź długość kolekcji.",
  KeyError: "Sprawdź, czy taki klucz istnieje w słowniku.",
  ZeroDivisionError: "Dzielnik nie może być zerem.",
  RecursionError: "Sprawdź, kiedy funkcja przestaje wywoływać samą siebie.",
  ModuleNotFoundError: "Sprawdź nazwę modułu. Instalacja pakietów z sieci jest wyłączona.",
};

function Output({ result, checks }: { result: PythonResult; checks: Check[] }) {
  const { stdout, stderr, error, truncated } = result;
  const passed = result.checks.filter(row => row.passed).length;
  return <>
    {stdout && <pre data-testid="python-stdout">{stdout}</pre>}
    {stderr && <pre className="py-error">{stderr}</pre>}
    {error && <div className="py-error" data-testid="python-error">
      <strong>{error.name}{error.line && ` · wiersz ${error.line}`}</strong>
      {Object.hasOwn(guidance, error.name) && <p>{guidance[error.name]}</p>}
      <pre>{error.message}</pre>
    </div>}
    {truncated && <p className="py-error">Wynik przekroczył 4096 znaków. Ogranicz liczbę wypisywanych danych.</p>}
    {!stdout && !stderr && !error && !result.checks.length &&
      <p>Program zakończony. {checks.some(check => check.expression)
        ? "Kliknij „Sprawdź”, aby wywołać funkcję w testach."
        : "Użyj print(), aby zobaczyć wynik."}</p>}
    {!!result.checks.length && <div className="py-tests">
      <strong data-testid="python-score">Zaliczone testy · {passed}/{checks.length}</strong>
      {result.checks.map((row, i) => {
        const check = checks[i];
        const Icon = row.passed ? CheckCircle2 : XCircle;
        return <div key={i} className={row.passed ? "py-pass" : "py-error"}>
          <div className="py-row"><Icon size={16} aria-hidden />
            <span className="sr-only">{row.passed ? "Zaliczono" : "Błąd"}</span>{check.label}</div>
          {check.expression && <pre>{check.expression}</pre>}
          {!row.passed && <>
            <span>Oczekiwano</span><pre>{check.expected}</pre>
            {row.error ? <pre>{row.error}</pre> : <><span>Otrzymano</span><pre>{row.actual || "(pusto)"}</pre></>}
          </>}
        </div>;
      })}
    </div>}
  </>;
}

type PanelProps = {
  initialCode: string;
  starter?: string;
  checks?: Check[];
  readOnly?: boolean;
  testId?: string;
  onCodeChange?: (code: string) => void;
  onSubmit?: (result: PythonResult, passed: boolean) => void;
  onPass?: () => void;
};

export function PythonPanel({ initialCode, starter, checks = [], readOnly, testId,
  onCodeChange, onSubmit, onPass }: PanelProps) {
  const [code, setCode] = useState(initialCode);
  const [stdin, setStdin] = useState("");
  const [result, setResult] = useState<PythonResult>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController>();
  const consoleHeading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!result || readOnly) return;
    const heading = consoleHeading.current;
    if (heading && heading.getBoundingClientRect().top > window.innerHeight - 130) {
      heading.scrollIntoView({ block: "center" });
    }
  }, [result, readOnly]);
  useEffect(() => () => {
    active.current?.abort();
    active.current = undefined;
  }, []);

  function change(next: string) {
    setCode(next);
    setResult(undefined);
    setStatus("");
    onCodeChange?.(next);
  }

  async function run(test: boolean) {
    if (active.current || readOnly || !code.trim()) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setResult(undefined);
    setStatus("Uruchamiam Pythona…");
    try {
      const output = await executePython({ code, stdin, checks: test ? checks : [] },
        controller.signal, () => setStatus("Program działa…"));
      if (active.current !== controller) return;
      setStatus("");
      setResult(output);
      if (test) {
        const passed = !output.error && !output.truncated && output.checks.length === checks.length &&
          output.checks.every(row => row.passed);
        onSubmit?.(output, passed);
        if (passed) onPass?.();
      }
    } catch (error) {
      if (active.current === controller) setStatus(error instanceof Error ? error.message : "Spróbuj ponownie.");
    } finally {
      if (active.current === controller) {
        active.current = undefined;
        setBusy(false);
      }
    }
  }

  return <div className="py-panel">
    <PythonEditor value={code} readOnly={busy || readOnly} onChange={change}
      testId={testId} onRun={() => run(false)} />
    {!readOnly && <>
      {!onSubmit && <details className="py-stdin">
        <summary>Dane do input(){stdin && " · wpisane"}</summary>
        <label>Każda odpowiedź w osobnym wierszu
          <textarea rows={2} maxLength={4096} value={stdin} data-testid="python-stdin"
            disabled={busy} onChange={event => {
              setStdin(event.target.value);
              setResult(undefined);
              setStatus("");
            }} />
        </label>
      </details>}
      <div className="py-buttons">
        {busy ? <button className="py-stop" onClick={() => active.current?.abort()} data-testid="button-stop-code">
          <Square size={15} aria-hidden /> Zatrzymaj
        </button> : <>
          <button className="py-run" title="Ctrl / ⌘ + Enter" disabled={!code.trim()}
            onClick={() => run(false)} data-testid="button-run-code">
            <Play size={16} aria-hidden /> Uruchom
          </button>
          {checks.length > 0 && <button className="py-check" disabled={!code.trim()}
            data-testid="button-check-code" onClick={() => run(true)}>
            {onSubmit ? "Zatwierdź" : "Sprawdź"}
          </button>}
          {starter !== undefined && <button className="py-reset" aria-label="Przywróć kod początkowy"
            title="Przywróć kod początkowy" disabled={code === starter}
            onClick={() => { if (window.confirm("Zastąpić zmiany kodem początkowym?")) change(starter); }}>
            <RotateCcw size={17} aria-hidden />
          </button>}
        </>}
      </div>
    </>}
    <div className="py-console" role="status" data-testid="python-console">
      <div ref={consoleHeading} className="py-row py-console-title"><Terminal size={15} aria-hidden /> Konsola</div>
      {result ? <Output result={result} checks={checks} /> :
        <p>{status || (onSubmit ? "Uruchom kod bez utraty serca. Zatwierdzenie oceni odpowiedź." :
          "Uruchom kod lub użyj Ctrl / ⌘ + Enter.")}</p>}
    </div>
  </div>;
}
