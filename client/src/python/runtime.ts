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
  return response.blob();
}

// Only runtime binaries are cached. Every execution gets a fresh interpreter.
let files: Promise<Blob[]> | undefined;
function loadFiles() {
  // Vite transforms .js responses in development, even when requested by fetch.
  // Read their source verbatim to keep the worker a classic script in both builds.
  return files ??= Promise.all([
    import.meta.env.DEV ? import("pyodide/pyodide.js?raw").then(m => new Blob([m.default])) : readFile(bootstrapURL),
    import.meta.env.DEV ? import("pyodide/pyodide.asm.js?raw").then(m => new Blob([m.default])) : readFile(asmURL),
    ...[wasmURL, stdlibURL, lockURL].map(readFile),
  ])
    .catch(error => { files = undefined; throw error; });
}

export function executePython(request: PythonRequest, signal: AbortSignal, onRunning: () => void) {
  return new Promise<PythonResult>((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.hidden = true;
    frame.title = "Python";
    const channel = new MessageChannel();
    const port = channel.port1;
    let disposed = false;
    let timer = window.setTimeout(() => fail("Uruchamianie Pythona trwało zbyt długo. Spróbuj ponownie."), STARTUP_MS);
    function dispose() {
      disposed = true;
      window.clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      port.postMessage("stop");
      port.close();
      frame.remove();
    }
    function fail(message: string) {
      dispose();
      reject(new Error(message));
    }
    function stop() { fail("Wykonanie zatrzymane. Możesz poprawić kod i uruchomić go ponownie."); }
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    const failure = "Nie udało się uruchomić Pythona. Sprawdź połączenie lub obsługę WebAssembly i spróbuj ponownie.";
    port.onmessage = ({ data }) => {
      if (disposed) return;
      if (data?.type === "running") {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => fail("Przekroczono limit 3 sekund. Sprawdź, czy pętla ma warunek zakończenia."), EXECUTION_MS);
        onRunning();
      } else if (data?.type === "result") {
        try {
          const result: PythonResult = JSON.parse(data.json);
          if (typeof result.stdout !== "string" || !Array.isArray(result.checks)) throw new Error();
          dispose();
          resolve(result);
        } catch { fail(failure); }
      } else {
        fail(failure);
      }
    };
    loadFiles().then(([bootstrap, asm, wasm, stdlib, lockfile]) => {
      if (disposed) return;
      frame.onload = () => {
        if (disposed) return;
        frame.contentWindow!.postMessage(
          { bootstrap, asm, wasm, stdlib, lockfile, workerSource, harness, request },
          "*", [channel.port2],
        );
      };
      frame.srcdoc = sandbox;
      document.body.append(frame);
    }).catch(() => { if (!disposed) fail(failure); });
  });
}
