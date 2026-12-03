import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/cinzel/400.css";
import "@fontsource/cinzel/700.css";
import "@fontsource/eb-garamond/400.css";
import "@fontsource/eb-garamond/400-italic.css";
import "./index.css";
import App from "./App";

if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("sw.js");
// chiede al browser di non sgomberare cache e registro quando manca spazio
navigator.storage?.persist?.();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
