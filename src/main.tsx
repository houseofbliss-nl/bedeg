import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import { registerPushWorker } from "./lib/push";
import "./styles.css";

// ÉTAPE 6 — enregistre le service worker (Web Push hors ligne) une seule fois.
registerPushWorker();

const router = getRouter();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
