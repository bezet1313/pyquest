import bootstrapURL from "pyodide/pyodide.js?url";
import asmURL from "pyodide/pyodide.asm.js?url";
import wasmURL from "pyodide/pyodide.asm.wasm?url";
import stdlibURL from "pyodide/python_stdlib.zip?url";
import lockURL from "pyodide/pyodide-lock.json?url";
import workerSource from "./worker.js?raw";
import sandbox from "./sandbox.html?raw";
import harness from "./evaluate.py?raw";

export type Check = { label: string; expression?: string; expected: string };
export type PythonRequest = { code: string; checks: Check[]; stdin?: string };
export type PythonResult = {
  stdout: string;
  stderr: string;
  checks: { actual: string; passed: boolean; error?: string }[];
  error?: { name: string; message: string; line?: number };
  truncated: boolean;
};

const STARTUP_MS = 60_000;
const EXECUTION_MS = 3_000;

async function readFile(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(STARTUP_MS) });
  if (!response.ok || response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("Nie udało się pobrać Pythona.");
  }
  return response.arrayBuffer();
}

// Only runtime binaries are cached. Every execution gets a fresh interpreter.
let files: Promise<ArrayBuffer[]> | undefined;
function loadFiles() {
  // Vite transforms .js responses in development, even when requested by fetch.
  // Read their source verbatim to keep the worker a classic script in both builds.
  return files ??= Promise.all([
    import.meta.env.DEV ? import("pyodide/pyodide.js?raw").then(m => new TextEncoder().encode(m.default).buffer) : readFile(bootstrapURL),
    import.meta.env.DEV ? import("pyodide/pyodide.asm.js?raw").then(m => new TextEncoder().encode(m.default).buffer) : readFile(asmURL),
    ...[wasmURL, stdlibURL, lockURL].map(readFile),
  ])
    .catch(error => { files = undefined; throw error; });
}

type Run = {
  request: PythonRequest;
  signal: AbortSignal;
  onRunning: () => void;
  resolve: (result: PythonResult) => void;
  reject: (error: Error) => void;
};

let warmupUsers = 0;
let idle: ReturnType<typeof prepareInterpreter> | undefined;

// Only a fresh, unused interpreter may occupy the warm slot. An execution
// claims it even when the frame is still loading and always disposes it.
function prepareInterpreter() {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.hidden = true;
  frame.title = "Python";
  const channel = new MessageChannel();
  const port = channel.port1;
  let disposed = false;
  let ready = false;
  let run: Run | undefined;
  const failure = "Nie udało się uruchomić Pythona. Sprawdź połączenie lub obsługę WebAssembly i spróbuj ponownie.";
  const startupTimeout = () => fail("Uruchamianie Pythona trwało zbyt długo. Spróbuj ponownie.");
  let timer = window.setTimeout(startupTimeout, STARTUP_MS);

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (idle?.dispose === dispose) idle = undefined;
    window.clearTimeout(timer);
    run?.signal.removeEventListener("abort", stop);
    port.postMessage("stop");
    port.close();
    frame.remove();
  }
  function fail(message: string) {
    dispose();
    run?.reject(new Error(message));
  }
  function stop() { fail("Wykonanie zatrzymane. Możesz poprawić kod i uruchomić go ponownie."); }

  function dispatch() {
    if (!ready || !run) return;
    try {
      port.postMessage(run.request);
    } catch { fail(failure); }
  }
  port.onmessage = ({ data }) => {
    if (disposed) return;
    if (data?.type === "ready" && !ready) {
      ready = true;
      if (!run) window.clearTimeout(timer);
      dispatch();
    } else if (data?.type === "running" && run) {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fail("Przekroczono limit 3 sekund. Sprawdź, czy pętla ma warunek zakończenia."), EXECUTION_MS);
      run.onRunning();
    } else if (data?.type === "result" && run) {
      try {
        const result: PythonResult = JSON.parse(data.json);
        if (typeof result.stdout !== "string" || !Array.isArray(result.checks)) throw new Error();
        dispose();
        run.resolve(result);
      } catch { fail(failure); }
    } else {
      fail(failure);
    }
  };
  loadFiles().then(([bootstrap, asm, wasm, stdlib, lockfile]) => {
    if (disposed) return;
    frame.onload = () => {
      if (disposed) return;
      // Avoid cross-origin Blob reads inside WebKit. Copy cached bytes once,
      // then transfer ownership to the frame and on to its disposable worker.
      const payload = {
        bootstrap: bootstrap.slice(0), asm: asm.slice(0), wasm: wasm.slice(0),
        stdlib: stdlib.slice(0), lockfile: lockfile.slice(0),
      };
      try {
        frame.contentWindow!.postMessage(
          { ...payload, workerSource, harness },
          "*", [channel.port2, ...Object.values(payload)],
        );
      } catch { fail(failure); }
    };
    frame.srcdoc = sandbox;
    document.body.append(frame);
  }).catch(() => { if (!disposed) fail(failure); });

  function execute(request: PythonRequest, signal: AbortSignal, onRunning: () => void) {
    return new Promise<PythonResult>((resolve, reject) => {
      run = { request, signal, onRunning, resolve, reject };
      if (signal.aborted) return stop();
      signal.addEventListener("abort", stop, { once: true });
      window.clearTimeout(timer);
      timer = window.setTimeout(startupTimeout, STARTUP_MS);
      dispatch();
    });
  }
  return { dispose, execute };
}

function warmNext() {
  if (warmupUsers && !idle) idle = prepareInterpreter();
}

export function enablePythonWarmup() {
  warmupUsers++;
  warmNext();
  return () => {
    if (--warmupUsers === 0) idle?.dispose();
  };
}

export function executePython(request: PythonRequest, signal: AbortSignal, onRunning: () => void) {
  const interpreter = idle ?? prepareInterpreter();
  idle = undefined;
  return interpreter.execute(request, signal, onRunning).finally(warmNext);
}
