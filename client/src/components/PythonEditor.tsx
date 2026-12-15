import { useId, useLayoutEffect, useMemo, useRef, type KeyboardEvent } from "react";
import { Code2, IndentDecrease, IndentIncrease } from "lucide-react";
import "../python-editor.css";

type EditorProps = {
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  maxLength?: number;
  onRun?: () => void;
  testId?: string;
};

const INDENT = "    ";
function nextIndent(before: string) {
  const line = before.slice(before.lastIndexOf("\n") + 1);
  return line.match(/^[ \t]*/)![0] + (/:\s*(?:#.*)?$/.test(line) ? INDENT : "");
}

const keywords = new Set("and as assert async await break case class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return try while with yield".split(" "));
const builtins = new Set("abs all any bool chr dict enumerate filter float input int isinstance len list map max min open print range repr reversed round set sorted str sum super tuple type zip".split(" "));

// A lightweight colour layer only. Python itself parses the program.
// Keep all source text in React text nodes, even inside comments and strings.
function highlight(source: string) {
  const tokens = /#[^\n]*|(?:[frub]{0,2})(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|[\p{L}_][\p{L}\p{N}_]*|\d[\d_]*(?:\.[\d_]*)?(?:e[+-]?\d+)?/giu;
  const nodes = [];
  let start = 0;
  for (const match of source.matchAll(tokens)) {
    const word = match[0];
    const kind = word.startsWith("#") ? "comment"
      : /['"]/.test(word) ? "string"
      : keywords.has(word) ? "keyword"
      : builtins.has(word) ? "builtin"
      : /^(?:\d|True$|False$|None$)/.test(word) ? "literal"
      : null;
    if (!kind) continue;
    const pos = match.index!;
    nodes.push(source.slice(start, pos), <span key={pos} className={"py-" + kind}>{word}</span>);
    start = pos + word.length;
  }
  nodes.push(source.slice(start));
  return nodes;
}

export function PythonEditor({
  value, onChange, onRun, readOnly = false, maxLength = 8192, testId = "input-code",
}: EditorProps) {
  const input = useRef<HTMLTextAreaElement>(null);
  const numbers = useRef<HTMLPreElement>(null);
  const mirror = useRef<HTMLPreElement>(null);
  const help = useId();
  const escapeTab = useRef(false);
  const highlighted = useMemo(() => highlight(value), [value]);
  const count = value.split("\n").length;
  const lines = useMemo(() => Array.from({ length: count }, (_, i) => i + 1).join("\n"), [count]);

  function syncScroll() {
    const { scrollLeft, scrollTop } = input.current!;
    numbers.current!.style.transform = "translateY(" + -scrollTop + "px)";
    mirror.current!.style.transform = "translate(" + -scrollLeft + "px," + -scrollTop + "px)";
  }
  useLayoutEffect(syncScroll, [value]);

  function replace(from: number, to: number, text: string) {
    const el = input.current!;
    el.setSelectionRange(from, to);
    // insertText preserves the browser's undo stack and dispatches input.
    // Fall back to setRangeText where the older editing API is unavailable.
    if (!document.execCommand?.("insertText", false, text)) {
      el.setRangeText(text, from, to, "end");
      onChange(el.value);
    }
  }

  function indent(dedent: boolean) {
    const el = input.current!;
    if (readOnly) return;
    el.focus({ preventScroll: true });
    const { selectionStart: start, selectionEnd: end } = el;
    const from = value.slice(0, start).lastIndexOf("\n") + 1;
    // A selection ending at column zero does not include that next line.
    const stop = value.indexOf("\n", Math.max(start, end - 1));
    const to = stop < 0 ? value.length : stop;
    const block = value.slice(from, to).split("\n");
    const updated = block.map(line => dedent ? line.replace(/^(?:\t| {1,4})/, "") : INDENT + line);
    const text = updated.join("\n");
    const delta = text.length - (to - from);
    if (value.length + delta > maxLength || !delta) return;
    const firstDelta = updated[0].length - block[0].length;
    replace(from, to, text);
    el.setSelectionRange(Math.max(from, start + firstDelta), Math.max(from, end + delta));
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (readOnly || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      escapeTab.current = true;
      return;
    }
    const bypass = escapeTab.current;
    escapeTab.current = false;
    if (event.key === "Tab" && !bypass && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      indent(event.shiftKey);
    } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && onRun) {
      event.preventDefault();
      onRun();
    } else if (event.key === "Enter") {
      const { selectionStart: start, selectionEnd: end } = event.currentTarget;
      const spaces = nextIndent(value.slice(0, start));
      if (spaces && value.length - (end - start) + spaces.length + 1 <= maxLength) {
        event.preventDefault();
        replace(start, end, "\n" + spaces);
      }
    }
  }

  return (
    <div className="py-editor">
      <div className="py-editor-bar">
        <span><Code2 size={16} aria-hidden /> Python</span>
        {readOnly ? <small>Tylko odczyt</small> : (
          <div className="py-editor-tools">
            {[true, false].map(dedent => {
              const label = dedent ? "Zmniejsz wcięcie" : "Zwiększ wcięcie";
              const Icon = dedent ? IndentDecrease : IndentIncrease;
              return <button key={label} type="button" title={label} aria-label={label}
                onMouseDown={e => e.preventDefault()} onClick={() => indent(dedent)}>
                <Icon size={19} aria-hidden />
              </button>;
            })}
          </div>
        )}
      </div>
      <span className="sr-only" id={help}>
        Tab zwiększa wcięcie. Shift i Tab zmniejszają wcięcie. Naciśnij Escape, a potem Tab, aby opuścić edytor.
        {onRun && " Ctrl lub Command z Enterem uruchamia kod."}
      </span>
      <div className="py-editor-body">
        <div className="py-editor-gutter" aria-hidden>
          <pre ref={numbers}>{lines}</pre>
        </div>
        <div className="py-editor-source">
          <pre aria-hidden ref={mirror}>{highlighted}</pre>
          <textarea
            ref={input}
            aria-label="Kod Pythona"
            aria-describedby={readOnly ? undefined : help}
            data-testid={testId}
            value={value}
            maxLength={maxLength}
            readOnly={readOnly}
            onScroll={syncScroll}
            onKeyDown={keyDown}
            onBlur={() => { escapeTab.current = false; }}
            onChange={event => {
              const el = event.currentTarget;
              // Handle virtual keyboards that don't send an Enter keydown.
              if ((event.nativeEvent as InputEvent).inputType === "insertLineBreak") {
                const spaces = nextIndent(el.value.slice(0, el.selectionStart - 1));
                if (spaces && el.value.length + spaces.length <= maxLength) {
                  el.setRangeText(spaces, el.selectionStart, el.selectionEnd, "end");
                }
              }
              onChange(el.value);
            }}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            wrap="off"
            dir="ltr"
          />
        </div>
      </div>
    </div>
  );
}
