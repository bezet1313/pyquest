// Loaded as text into an opaque-origin, one-use worker, after Pyodide and its
// Emscripten bootstrap. No user source is included in the JavaScript bundle.
self.onmessage = async ({ data }) => {
  const { wasm, stdlib, lockfile, harness } = data;
  const send = self.postMessage.bind(self);
  const base = "https://pyquest.invalid/";
  // Serve the three packaged resources from memory. No network is needed here.
  const files = new Map([
    [base + "pyodide.asm.wasm", [wasm, "application/wasm"]],
    [base + "python_stdlib.zip", [stdlib, "application/zip"]],
    [base + "pyodide-lock.json", [lockfile, "application/json"]],
  ]);
  self.fetch = async url => {
    const file = files.get(String(url));
    if (!file) throw new Error("Połączenia sieciowe są wyłączone w pracowni.");
    return new Response(file[0], { headers: { "Content-Type": file[1] } });
  };
  try {
    const python = await self.loadPyodide({
      indexURL: base, jsglobals: Object.create(null),
      stdout: () => {}, stderr: () => {}, stdin: () => undefined,
    });
    self.onmessage = ({ data: request }) => {
      self.onmessage = null;
      try {
        python.globals.set("request_json", JSON.stringify(request));
        send({ type: "running" });
        const result = python.runPython(harness, { filename: "pyquest.py" });
        send({ type: "result", json: result });
      } catch {
        send({ type: "failed" });
      }
    };
    send({ type: "ready" });
  } catch {
    send({ type: "failed" });
  }
};
