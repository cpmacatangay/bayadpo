import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope/wght.css";
import { App } from "./app/App";
import "./features/pwa/installPrompt";
import { initMonitoring } from "./lib/monitoring";
import "./styles/global.css";

initMonitoring();

const root = document.getElementById("root");

if (!root) {
  throw new Error("BayadPo root element is missing.");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js");
  });
}
