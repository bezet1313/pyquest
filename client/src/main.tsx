import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Static HTTPS deployments, like the offline edition, store progress locally.
if (import.meta.env.MODE === "standalone") window.__NATIVE__ = true;

if (!window.location.hash) {
  window.location.hash = "#/";
}

createRoot(document.getElementById("root")!).render(<App />);
