"use node";
import { v } from "convex/values";
import {
  type Browser,
  type BrowserContext,
  chromium,
  type Frame,
  type Page,
} from "playwright-core";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { type ActionCtx, internalAction } from "./_generated/server";
import { inspect } from "./daytona";
import { type Action, demandOf, gate, RUN_LIMITS } from "./lib/gate";
import { judge } from "./lib/judge";
import { type Listed, listControls, looks, withoutHiddenFields } from "./lib/page";
import { priceIn } from "./lib/price";
import { fileSize, printed } from "./lib/receipt";
import { readRobots } from "./lib/robots";
import { type KnownMove, recall } from "./lib/route";
import type { SampleFile } from "./lib/samples";
import type { Check, Demand, Quote } from "./lib/stamps";
import {
  demandIn,
  findNewQuote,
  freeWayLeft,
  isBotCheck,
  isCloseButton,
  isUsedUp,
  pictureType,
} from "./lib/words";
import { expectedOf, SAMPLES } from "./lib/work";
import { nextMove } from "./mastra";
import { reportRun, span, watchRun } from "./sentry";

const API = "https://api.anchorbrowser.io/v1/sessions";
/** Every site we visit is told who we are. */
export const BOT = "FreeUntilBot/0.1 (+https://github.com/malbolged/free-until)";
const MAX_FILE_BYTES = 15_000_000;
/** Anchor's prices. Data is extra, so what we store is a low estimate. */
const BROWSER_DOLLARS = 0.01;
const HOUR_DOLLARS = 0.05;
const ASKED: Record<Demand, string> = {
  account: "an account",
  email: "an email address",
  phone: "a phone number",
  card: "a card",
  payment: "money",
};

const anchor = (path = "", init: RequestInit = {}) =>
  fetch(API + path, {
    ...init,
    headers: {
      "anchor-api-key": process.env.ANCHORBROWSER_API_KEY ?? "",
      "content-type": "application/json",
    },
    signal: AbortSignal.timeout(40_000),
  });

/** Anchor blocks adverts and cookie banners unless told not to. */
const AS_IT_IS = { adblock: { active: false }, popup_blocker: { active: false } };

async function startBrowser(settings = {}): Promise<{ id: string; browser: Browser }> {
  const session = {
    timeout: { max_duration: 5, idle_timeout: 1 },
    credit_limit: RUN_LIMITS.dollars,
  };
  const request = { method: "POST", body: JSON.stringify({ session, browser: settings }) };
  let response = await anchor("", request);
  // Our plan allows five new browsers a minute, so wait for a turn.
  for (let waits = 0; response.status === 429 && waits < 6; waits++) {
    await new Promise((done) => setTimeout(done, 12_000 + Math.random() * 6000));
    response = await anchor("", request);
  }
  const { data } = (await response.json()) as { data?: { id: string; cdp_url: string } };
  if (!data) throw new Error(`Anchor did not start a browser (${response.status})`);
  try {
    return { id: data.id, browser: await chromium.connectOverCDP(data.cdp_url) };
  } catch (error) {
    await anchor(`/${data.id}`, { method: "DELETE" });
    throw error;
  }
}

type Trace = { step: number; did: string; url: string; model?: string };
/** `link` is a short-lived address of the same file, when Anchor gave us one. */
type Files = ReturnType<(typeof SAMPLES)[SampleFile]>;
type Downloaded = { name: string; content: Buffer; link?: string };

/**
 * Runs one tool from the catalog and saves its receipt. Pass `more` to run it again afterwards, or
 * `again` to repeat the steps behind its public stamp.
 */
export const run = internalAction({
  args: { slug: v.string(), more: v.optional(v.number()), again: v.optional(v.boolean()) },
  handler: async (ctx, { slug, more = 0, again = false }): Promise<unknown> => {
    const opened: Opened = await ctx.runMutation(internal.runs.begin, { slug, again });
    const result = await finishRun(ctx, opened);
    // Nothing to repeat means this was a fresh run, and a stamp needs two of those.
    const left = again && !opened.repeat ? 1 : more;
    if (left > 0) await ctx.scheduler.runAfter(0, internal.anchor.run, { slug, more: left - 1 });
    return result;
  },
});

/** Runs one tool with a visitor's own link, while they watch. */
export const live = internalAction({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }): Promise<void> => {
    await finishRun(ctx, await ctx.runQuery(internal.live.load, { runId }));
  },
});

/**
 * Only opens a tool's page, with nothing blocked and nothing pressed, and lists who else it calls.
 * This is apart from the real runs, because those use a browser that blocks adverts.
 */
export const look = internalAction({
  args: { slug: v.string() },
  handler: async (ctx, { slug }): Promise<string[]> => {
    const tool: Doc<"tools"> | null = await ctx.runQuery(internal.claims.tool, { slug });
    if (!tool || tool.hidden) throw new Error(`No such tool: ${slug}`);
    if ((await robotsOf(tool.startUrl)) !== "allowed") return [];
    const began = Date.now();
    const hosts = new Set<string>();
    const { id, browser } = await startBrowser(AS_IT_IS);
    try {
      const context = browser.contexts()[0] ?? (await browser.newContext());
      const page = context.pages()[0] ?? (await context.newPage());
      await introduce(context, page);
      page.on("request", (request) => {
        const { protocol, hostname } = new URL(request.url());
        if (protocol === "https:" || protocol === "http:") hosts.add(hostname);
      });
      await page.goto(tool.startUrl, { timeout: 30_000, waitUntil: "domcontentloaded" });
      await page.waitForTimeout(12_000);
    } finally {
      await browser.close().catch(() => undefined);
      await anchor(`/${id}`, { method: "DELETE" });
    }
    const found = [...hosts].toSorted();
    await ctx.runMutation(internal.visits.save, {
      toolId: tool._id,
      hosts: found,
      dollars: costOf(began),
    });
    return found;
  },
});

const costOf = (began: number) =>
  BROWSER_DOLLARS + ((Date.now() - began) / 3_600_000) * HOUR_DOLLARS;

/** Reads a site's rules for robots. When we can't, we stay out. */
async function robotsOf(startUrl: string) {
  try {
    const robots = await fetch(new URL("/robots.txt", startUrl), {
      headers: { "user-agent": BOT },
      signal: AbortSignal.timeout(12_000),
    });
    return readRobots(robots.status, await robots.text(), startUrl);
  } catch {
    return "unknown" as const;
  }
}

/** Adds our name to every request a page makes. */
async function introduce(context: BrowserContext, page: Page) {
  const agent = await page.evaluate(() => navigator.userAgent).catch(() => "Mozilla/5.0");
  const cdp = await context.newCDPSession(page);
  if (!agent.includes(BOT)) {
    await cdp.send("Network.setUserAgentOverride", { userAgent: `${agent} ${BOT}` });
  }
}

type Opened = {
  runId: Id<"runs">;
  tool: Doc<"tools">;
  job: Doc<"jobs">;
  /** The moves that worked last time, for a visitor's run or a daily repeat. */
  route?: KnownMove[];
  repeat?: boolean;
};

const finishRun = (ctx: ActionCtx, opened: Opened) =>
  watchRun(opened.tool.slug, () => complete(ctx, opened));

async function complete(ctx: ActionCtx, { runId, tool, job, route, repeat }: Opened) {
  const began = Date.now();
  // A visitor's own link only goes to our usual AI, never to the spare one.
  const own =
    route && !repeat && Object.values(job.values).some((value) => /^https?:/i.test(value));
  const used = { asks: 0, spare: !own };
  const result = await attempt(ctx, runId, tool, job, used, route).catch((error: unknown) => ({
    ended: `crashed: ${String(error).slice(0, 200)}`,
    error,
    trace: [] as Trace[],
    outcome: null,
    taken: [] as KnownMove[],
  }));
  const dollars = costOf(began);
  const { outcome, ended, trace, error } = result;
  reportRun({
    tool: tool.slug,
    ended,
    stamp: outcome?.verdict.stamp ?? null,
    error,
    secrets: Object.values(job.values),
  });
  // A visitor's run never changes the steps that public runs rest on.
  if ((!route || repeat) && (ended === "file" || ended === "wall")) {
    await ctx.runMutation(internal.routes.save, { toolId: tool._id, moves: result.taken });
  }
  const stamp: string | null = await ctx.runMutation(internal.runs.finish, {
    runId,
    dollars,
    outcome,
    asks: used.asks,
  });
  return { ended, stamp, verdict: outcome?.verdict ?? null, trace };
}

/** Does one job on one tool, and lets `judge` name the result. A null outcome is our own fault. */
async function attempt(
  ctx: ActionCtx,
  runId: Id<"runs">,
  tool: Doc<"tools">,
  job: Doc<"jobs">,
  used: { asks: number; spare: boolean },
  route: KnownMove[] = [],
) {
  const { startUrl, approvedHosts } = tool;
  const { values, file } = job;
  const began = Date.now();
  const trace: Trace[] = [];
  /** What we really did, in order, so the next visitor does not have to wait for the AI. */
  const taken: KnownMove[] = [];
  let lines = 0;
  const print = async (text: string, page?: Page) => {
    // The photo of a stop is proof, so people must be able to read it. The others may be small.
    const picture = page && (await photograph(page, text.startsWith("Stopped")).catch(() => null));
    const screenshot = picture
      ? await ctx.storage.store(new Blob([new Uint8Array(picture)], { type: "image/jpeg" }))
      : null;
    await ctx.runMutation(internal.runs.print, { runId, number: ++lines, text, screenshot });
  };
  const result = {
    robots: "unknown" as "allowed" | "refused" | "unknown",
    botCheck: false,
    wall: null as { demand: Demand; quote: Quote } | null,
    ended: "",
    error: null as unknown,
  };
  const close = (
    returned: Downloaded | null,
    checks: Check[],
    picture: Id<"_storage"> | null = null,
  ) => ({
    ended: result.ended,
    error: result.error,
    trace,
    taken,
    outcome: result.ended.startsWith("crashed")
      ? null
      : {
          robots: result.robots,
          ended: result.ended,
          file: returned && { name: returned.name, bytes: returned.content.length, picture },
          checks,
          verdict: judge({ ...result, fileReturned: returned !== null, checks, limits: [] }),
        },
  });

  result.robots = await robotsOf(startUrl);
  if (result.robots !== "allowed") {
    result.ended = "robots";
    return close(null, []);
  }

  let returned: Downloaded | null = null;
  const { id, browser } = await span("browser.start", "Anchor browser", startBrowser);
  try {
    const context = browser.contexts()[0] ?? (await browser.newContext());
    let downloads = 0;
    const watch = async (page: Page) => {
      page.on("download", () => void downloads++);
      await introduce(context, page);
    };
    const first = context.pages()[0] ?? (await context.newPage());
    await watch(first);
    context.on("page", (page) => void watch(page).catch(() => undefined));
    await first.goto(startUrl, { timeout: 30_000, waitUntil: "domcontentloaded" });
    await first.waitForTimeout(3000);
    await print(`Opened ${new URL(startUrl).hostname.replace(/^www\./, "")}`, first);

    const history: string[] = [];
    const { text: startText } = await read(first);
    let refusals = 0;
    let acted = 0;
    let following = route.length > 0;
    /** File fields that took our file without the page noticing. The visible button is next. */
    let deaf = false;
    const samples: Files = file ? SAMPLES[file]() : [];
    /** How many of them the page has. */
    let given = 0;
    for (let step = 1; ; step++) {
      const page = context.pages().at(-1) ?? first;
      if (downloads > 0) {
        returned = await collect(id);
        result.ended = returned ? "file" : "download-lost";
        break;
      }
      const seconds = (Date.now() - began) / 1000;
      if (seconds >= RUN_LIMITS.seconds || step > RUN_LIMITS.steps) {
        result.ended = "limit";
        break;
      }
      const seen = await read(page);
      const { controls, frames, text, title } = seen;
      if (isBotCheck(title, text)) {
        result.botCheck = true;
        result.ended = "bot-check";
        break;
      }
      // Follow the known route for as long as the page looks the same. After that, ask.
      let known = following ? recall(route[taken.length], controls) : null;
      if (following && !known && route[taken.length]) {
        await page.waitForTimeout(2500);
        const again = await read(page);
        known = recall(route[taken.length], again.controls);
        if (known) {
          controls.splice(0, controls.length, ...again.controls);
          frames.splice(0, frames.length, ...again.frames);
        }
      }
      if (!known) {
        following = false;
        used.asks++;
      }
      const { move, model } = known
        ? { move: known, model: "known route" }
        : await span("gen_ai.invoke_agent", "Mastra next move", () =>
            nextMove(
              {
                job: job.task,
                values,
                url: page.url(),
                text,
                controls: deaf ? withoutHiddenFields(controls) : controls,
                history,
              },
              refusals > 0 || circling(history),
              used.spare,
            ),
          );
      const note = (did: string) => {
        history.push(did);
        trace.push({ step, did, url: page.url().slice(0, 120), model });
      };

      if (move.move === "blocked") {
        const quote = findNewQuote(move.quote ?? "", startText, text);
        // The model only points at the words. What they ask for is read by code.
        const demand = quote && demandIn(quote);
        if (quote && isUsedUp(quote)) {
          await print("Stopped. Someone before us had used up the free allowance", page);
          result.ended = "used-up";
          break;
        }
        note(`blocked: ${demand} “${quote ?? "NOT NEW ON PAGE: " + move.quote}”`);
        // Marketing copy is not a wall. We must have tried, and the page must really be asking.
        const asking = controls.some((control) => demandOf(control) !== null);
        const readable = async (words: string) =>
          (await bringIntoView(page, words)) ||
          ((await closePopup(page, startUrl, approvedHosts, print)) &&
            (await bringIntoView(page, words)));
        const free = freeWayLeft(controls, history);
        if (quote && demand && !free && acted > 0 && asking && (await readable(quote))) {
          result.wall = { demand, quote: { text: quote, step: lines + 1 } };
          await print(`Stopped. The page asked for ${ASKED[demand]}`, page);
          const price = priceIn(text, startText);
          if (price) await print(`The price it showed: “${price}”`);
          result.ended = "wall";
          break;
        }
        // "Sign in to continue" with a cross in its corner is an offer. A person would close it.
        if (!free && acted > 0 && (await closePopup(page, startUrl, approvedHosts, print))) {
          history.push("closed a pop-up");
          continue;
        }
        history.push(
          free
            ? `not accepted: “${free}” still says free, so press that first`
            : "not accepted: try the tool itself before calling it blocked",
        );
        if (++refusals >= 3) {
          result.ended = "stuck";
          break;
        }
        continue;
      }
      if (move.move === "wait") {
        // Slow work needs longer and longer looks, or the waiting alone uses up all our moves.
        const waits = history.length - history.findLastIndex((did) => did !== "waited");
        note("waited");
        await page.waitForTimeout(Math.min(waits, 4) * 5000);
        continue;
      }

      const control = controls.find((c) => c.index === move.control);
      // Models sometimes answer with the content instead of its name. Both are safe.
      const typed =
        values[move.value ?? ""] ?? Object.values(values).find((value) => value === move.value);
      if (
        !control ||
        (move.move === "type" && typed === undefined) ||
        (move.move === "upload" && !file)
      ) {
        note(`impossible move: ${move.move} ${move.control} ${move.value ?? ""}`);
        if (++refusals >= 3) {
          result.ended = "stuck";
          break;
        }
        continue;
      }
      const action: Action =
        move.move === "type"
          ? { kind: "type", control, text: typed ?? "" }
          : { kind: move.move, control };
      const ruling = gate(action, {
        home: startUrl,
        approvedHosts,
        used: { steps: step - 1, seconds, dollars: 0 },
      });
      if (!ruling.ok) {
        note(
          `refused (${ruling.why === "demand" ? ruling.demand : ruling.why}): ${move.move} “${control.label}”`,
        );
        if (ruling.why === "limit" || ++refusals >= 4) {
          result.ended = ruling.why === "limit" ? "limit" : "stuck";
          break;
        }
        continue;
      }

      note(
        `${move.move} “${control.label || control.hints}”${move.value ? ` = ${move.value}` : ""}`,
      );
      try {
        const place = frames[control.index];
        if (!place) throw new Error("The control is gone");
        // Some jobs need several files, and some pages take only one at a time.
        const left = samples.slice(given);
        const gaveFiles = await perform(page, place, action, left.length ? left : samples);
        acted++;
        const value = Object.keys(values).find((name) => values[name] === typed) ?? null;
        const { tag, type, label } = control;
        await page.waitForTimeout(3000).catch(() => undefined);
        // Some pages ignore a file put straight into a hidden field. Then we press their button.
        const gave = move.move === "upload" && type === "file";
        const same = move.move !== "type" && looks(seen) === looks(await read(page));
        if (same) history.push(`${history.pop()} ${UNCHANGED}`);
        if (gave && same) {
          deaf = true;
        } else {
          given = Math.min(samples.length, given + gaveFiles);
          if (gaveFiles && samples.length > 1) {
            history.push(`${history.pop()} (the page took ${given} of ${samples.length} files)`);
          } else if (gave) {
            history.push(`${history.pop()} (the page took the file)`);
          }
          taken.push({ move: move.move, tag, type, label, value: typed ? value : null });
        }
        await print(
          printed(action, action.kind === "type" ? nameOf(values, action.text) : null),
          page,
        );
      } catch (error) {
        const failed = `${history.pop()} (failed: ${String(error).split("\n")[0]?.slice(0, 90)})`;
        trace.pop();
        note(failed);
      }
    }
  } catch (error) {
    result.ended = `crashed: ${String(error).slice(0, 200)}`;
    result.error = error;
  } finally {
    await browser.close().catch(() => undefined);
    // Closing the connection does not end the session, and an open session keeps costing money.
    await anchor(`/${id}`, { method: "DELETE" });
  }

  if (!returned) return close(null, []);
  await print(`A file came back: ${returned.name}, ${fileSize(returned.content.length)}`);
  const { content, link } = returned;
  const checks = await span("file.inspect", "Daytona file check", () =>
    inspect(content, expectedOf(job.slug, values), link),
  ).catch((): Check[] => []);
  const type = pictureType(returned.content);
  const picture = type
    ? await ctx.storage.store(new Blob([new Uint8Array(returned.content)], { type }))
    : null;
  return close(returned, checks, picture);
}

/** Photos are most of what a run sends out, and we pay for that. A small one is a third the size. */
async function photograph(page: Page, sharp: boolean): Promise<Buffer> {
  if (sharp) return await page.screenshot({ type: "jpeg", quality: 45, timeout: 8000 });
  const cdp = await page.context().newCDPSession(page);
  try {
    const { cssVisualViewport: view } = await cdp.send("Page.getLayoutMetrics");
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 45,
      clip: {
        x: view.pageX,
        y: view.pageY,
        width: view.clientWidth,
        height: view.clientHeight,
        scale: 0.6,
      },
    });
    return Buffer.from(data, "base64");
  } finally {
    await cdp.detach().catch(() => undefined);
  }
}

const nameOf = (values: Record<string, string>, text: string) =>
  Object.keys(values).find((name) => values[name] === text) ?? null;

/** The photo of a wall must show the words we quote. If a person can't see them, it is no wall. */
export async function bringIntoView(page: Page, quote: string): Promise<boolean> {
  const words = page.getByText(quote).filter({ visible: true }).first();
  try {
    await words.scrollIntoViewIfNeeded({ timeout: 4000 });
    return await words.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const onTop = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return onTop !== null && (element.contains(onTop) || onTop.contains(element));
    });
  } catch {
    return false;
  }
}

/** An advert may lie on top of the words. Close it the way a person would, and say so. */
export async function closePopup(
  page: Page,
  home: string,
  approvedHosts: string[],
  print: (text: string, page: Page) => Promise<void>,
): Promise<boolean> {
  const { controls, frames } = await read(page);
  const control = controls.find((c) => isCloseButton(c.label) && c.onScreen && !c.covered);
  const place = control && frames[control.index];
  if (!control || !place) return false;
  const action: Action = { kind: "click", control };
  const used = { steps: 0, seconds: 0, dollars: 0 };
  if (!gate(action, { home, approvedHosts, used }).ok) return false;
  try {
    await perform(page, place, action, []);
    await page.waitForTimeout(1000);
  } catch {
    return false;
  }
  await print("Closed a pop-up", page);
  return true;
}

const UNCHANGED = "(the page did not change)";

/** True when the last three moves were the same, or kept waiting. */
function circling(history: string[]): boolean {
  const last = history.slice(-3).map((did) => did.replace(/ \((failed|the page did).*/, ""));
  return last.length === 3 && new Set(last).size === 1;
}

/** Lists the controls of every frame under one set of numbers. */
async function read(page: Page) {
  const controls: Listed[] = [];
  const frames: { frame: Frame; index: number }[] = [];
  for (const frame of page.frames()) {
    const found = await Promise.race([
      frame.evaluate(listControls).catch((error: unknown) => {
        // Side frames may refuse us. The page itself may not, or we would be working blind.
        if (frame === page.mainFrame()) throw error;
        return [];
      }),
      new Promise<Listed[]>((done) => setTimeout(() => done([]), 4000)),
    ]);
    for (const control of found) {
      frames.push({ frame, index: control.index });
      controls.push({ ...control, index: controls.length });
    }
  }
  const text = await page.evaluate(() => document.body.innerText).catch(() => "");
  return { controls, frames, text, title: await page.title().catch(() => "") };
}

/** Does one move. Answers how many files the page was given. */
async function perform(
  page: Page,
  at: { frame: Frame; index: number },
  action: Action,
  samples: Files,
): Promise<number> {
  const handle = await at.frame.evaluateHandle(
    ({ index, typing }) => {
      const found = (window as unknown as { __freeUntil: Element[] }).__freeUntil[index];
      // Nobody can type into a label, but it stands for a field.
      const field = "input, textarea, [contenteditable=true]";
      return typing && found instanceof HTMLLabelElement
        ? (found.control ?? found.querySelector(field) ?? found)
        : found;
    },
    { index: at.index, typing: action.kind === "type" },
  );
  const element = handle.asElement();
  if (!element) throw new Error("The control is gone");

  if (action.kind === "type") {
    // Clear the field, then press real keys. Some pages only react to those.
    await element.fill("", { timeout: 8000 });
    await element.focus();
    await page.keyboard.type(action.text, { delay: 15 });
  } else if (action.kind === "upload" && action.control.type === "file") {
    const many = await element.evaluate((field) => (field as HTMLInputElement).multiple);
    const giving = many ? samples : samples.slice(0, 1);
    await element.setInputFiles(giving);
    return giving.length;
  } else if (action.kind === "upload") {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 9000 }),
      element.click({ timeout: 8000 }),
    ]);
    const giving = chooser.isMultiple() ? samples : samples.slice(0, 1);
    await chooser.setFiles(giving);
    return giving.length;
  } else {
    await element.click({ timeout: 8000 });
  }
  return 0;
}

/** Fetches the finished download from Anchor. */
async function collect(sessionId: string): Promise<Downloaded | null> {
  for (let tries = 0; tries < 12; tries++) {
    const response = await anchor(`/${sessionId}/downloads`);
    const { data } = (await response.json()) as {
      data?: { items?: { file_link: string; suggested_file_name: string; size: number }[] };
    };
    const item = data?.items?.at(-1);
    if (item && item.size > MAX_FILE_BYTES) return null;
    if (item?.file_link.startsWith("https://api.anchorbrowser.io/")) {
      const file = await fetch(item.file_link, {
        headers: { "anchor-api-key": process.env.ANCHORBROWSER_API_KEY ?? "" },
      });
      const found = file.ok ? await unwrap(file) : null;
      if (found && found.content.length > 0) return { name: item.suggested_file_name, ...found };
    }
    await new Promise((done) => setTimeout(done, 1500));
  }
  return null;
}

/** Anchor answers with a short-lived link to the file, wrapped in JSON. */
async function unwrap(response: Response): Promise<Omit<Downloaded, "name"> | null> {
  if (!response.headers.get("content-type")?.includes("json")) {
    return { content: Buffer.from(await response.arrayBuffer()) };
  }
  const quoted = (await response.text()).match(/"(https:[^"]+)"/)?.[1];
  if (!quoted) return null;
  const link = JSON.parse(`"${quoted}"`) as string;
  // The link is already signed, so our key must not travel with it.
  const file = await fetch(link, { signal: AbortSignal.timeout(30_000) });
  return file.ok ? { content: Buffer.from(await file.arrayBuffer()), link } : null;
}
