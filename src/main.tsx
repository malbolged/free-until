import "@fontsource/departure-mono/latin.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "./look/base.css";
import "./look/paper.css";
import "./look/hero.css";
import "./look/promises.css";
import "./look/tricks.css";
import "./look/race.css";
import "./look/live.css";
import "./look/pages.css";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Access } from "./Access";
import { Accuracy } from "./Accuracy";
import { App } from "./App";
import { Embed } from "./Embed";
import { Helper } from "./Helper";
import { Guess } from "./Guess";
import { How } from "./How";
import { Invite } from "./Invite";
import { Job } from "./Job";
import { keepPages } from "./kept";
import { Numbers } from "./Numbers";
import { Oops } from "./Oops";
import { Suggest } from "./Suggest";
import { Tool } from "./Tool";
import { Versus } from "./Versus";

/** Signing in needs a big library, so only the makers' page loads it. */
const Maker = lazy(() => import("./Maker"));

keepPages();

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);
const path = location.pathname.replace(/\/$/, "");

createRoot(root).render(
  <StrictMode>
    <Oops>
      {path === "/invite" ? (
        <Invite />
      ) : path === "/access" ? (
        <Access />
      ) : path === "/helper" ? (
        <Helper />
      ) : (
        <ConvexProvider client={convex}>
          {path === "/accuracy" ? (
            <Accuracy />
          ) : path === "/maker" ? (
            <Suspense>
              <Maker convex={convex} />
            </Suspense>
          ) : path === "/guess" ? (
            <Guess />
          ) : path === "/how" ? (
            <How />
          ) : path === "/numbers" ? (
            <Numbers />
          ) : path === "/suggest" ? (
            <Suggest />
          ) : path.startsWith("/embed/") ? (
            <Embed job={path.slice("/embed/".length)} />
          ) : path.startsWith("/vs/") ? (
            <Versus pair={path.slice("/vs/".length)} />
          ) : path.startsWith("/tool/") ? (
            <Tool slug={path.slice("/tool/".length)} />
          ) : path.startsWith("/job/") ? (
            <Job slug={path.slice("/job/".length)} />
          ) : (
            <App />
          )}
        </ConvexProvider>
      )}
    </Oops>
  </StrictMode>,
);
