import "@fontsource/departure-mono/latin.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "./style.css";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Accuracy } from "./Accuracy";
import { App } from "./App";
import { Invite } from "./Invite";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);
const path = location.pathname.replace(/\/$/, "");

createRoot(root).render(
  <StrictMode>
    {path === "/invite" ? (
      <Invite />
    ) : (
      <ConvexProvider client={convex}>
        {path === "/accuracy" ? <Accuracy /> : <App />}
      </ConvexProvider>
    )}
  </StrictMode>,
);
