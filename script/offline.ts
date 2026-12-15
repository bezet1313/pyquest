import { readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";

// Use the very same Vite output as the web release. An optional dist directory
// lets tests build a separate copy without touching the production directory.
const dist = process.argv[2] ?? "dist";
const root = join(dist, "public");
const asset = (name: string) => readFileSync(join(root, "assets", name));
const target = join(dist, "PyQuest_1.3_beta_offline.html");
const notices = readFileSync(new URL("../THIRD_PARTY_NOTICES.txt", import.meta.url), "utf8");
const html = readFileSync(join(root, "index.html"), "utf8")
  .replace(/\s*<link\b[^>]*\bhref="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>/gi, "");
const script = html.match(/<script\b[^>]*\bsrc="\.\/assets\/([\w.-]+\.js)"[^>]*><\/script>/);
const style = html.match(/<link\b[^>]*\bhref="\.\/assets\/([\w.-]+\.css)"[^>]*>/);
if (!script || !style) throw new Error("Brak zasobów gry. Najpierw wykonaj npm run build.");

// File URLs can't be fetched reliably from a local page. Keep the existing
// sandbox and worker intact and give their loader self-contained data URLs.
const mime: Record<string, string> = {
  ".js": "text/javascript",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".json": "application/json",
};
const files = new Set<string>();
const code = asset(script[1]).toString("utf8").replace(
  /new URL\(["']((?:pyodide|python_stdlib)[\w.-]+)["'],\s*import\.meta\.url\)\.href/g,
  (_, name: string) => {
    const type = mime[extname(name)];
    if (!type) throw new Error("Nieznany format zasobu Pythona " + name);
    files.add(name);
    return JSON.stringify("data:" + type + ";base64," + asset(name).toString("base64"));
  },
);
const css = asset(style[1]).toString("utf8")
  .replace(/@import\s*(?:url\(\s*)?["']https:\/\/fonts\.googleapis\.com\/[^"']+["']\s*\)?\s*;/gi, "");
const shell = html.replace(script[0], "").replace(style[0], "");
if (files.size !== 5 || /import\.meta\.url|\bimport\s*\(/.test(code)
  || /@import|url\((?!\s*["']?data:)/i.test(css)
  || /\b(?:href|src)="(?!data:)/i.test(shell)) {
  throw new Error("Wykryto brakujące lub zewnętrzne zasoby. Sprawdź wynik kompilacji Vite.");
}

// Inline JS includes strings such as the HTML for the sandbox. Never let a
// closing tag in a string end the outer script, or expand $ patterns in JS.
const escapeScript = (text: string) => text.replace(/<\/script/gi, "<\\/script");
const output = shell.replace("</head>", () => [
  '<script type="text/plain" id="third-party-notices">' + escapeScript(notices) + "</script>",
  "<style>" + css.replace(/<\/style/gi, "<\\/style") + "</style>",
  "<script>window.__NATIVE__=true;</script>",
  '<script type="module">' + escapeScript(code) + "\n</script>",
  "</head>",
].join("\n"));
writeFileSync(target, output);
console.log("Zapisano", target, "(" + Buffer.byteLength(output) + " B)");
