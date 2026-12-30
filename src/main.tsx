import "@fontsource/departure-mono/latin.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "./look/base.css";
import "./look/paper.css";
import "./look/hero.css";
import "./look/race.css";
import "./look/live.css";
import "./look/pages.css";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Accuracy } from "./Accuracy";
import { App } from "./App";
import { Invite } from "./Invite";
import { Tool } from "./Tool";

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
        {path === "/accuracy" ? (
          <Accuracy />
        ) : path.startsWith("/tool/") ? (
          <Tool slug={path.slice("/tool/".length)} />
        ) : (
          <App />
        )}
      </ConvexProvider>
    )}
  </StrictMode>,
);
