import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/app.css";

// Apply the last known theme before React renders so the pre-hydration frame matches it
try {
  const savedTheme = localStorage.getItem("lgtab_theme");
  if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "auto") {
    document.documentElement.setAttribute("data-theme", savedTheme);
  }
} catch {
  // storage unavailable: keep the default
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
