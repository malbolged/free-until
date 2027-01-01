import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { httpRouter } from "convex/server";
import { api, components, internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { badge } from "./lib/badge";

const limits = new RateLimiter(components.rateLimiter, {
  chat: { kind: "token bucket", rate: 60, period: MINUTE },
});

const http = httpRouter();

/** Telegram posts every message to our bot here, and Photon reads it. */
http.route({
  path: "/photon",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.arrayBuffer();
    const word = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (body.byteLength > 200_000) return new Response(null, { status: 413 });
    const { ok } = await limits.limit(ctx, "chat");
    if (!ok) return new Response(null, { status: 429 });
    const status = await ctx.runAction(internal.photon.receive, { word, body });
    return new Response(null, { status });
  }),
});

/** Every public stamp, for anyone who wants to reuse it. A tool without a public stamp is left out. */
http.route({
  path: "/stamps.json",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const board = await ctx.runQuery(api.receipts.board);
    const site = (process.env.CONVEX_SITE_URL ?? "").replace(/\/api$/, "");
    const stamps = board.flatMap(({ title, receipts }) =>
      receipts.map(({ slug, name, url, verdict, ranAt, says }) => ({
        job: title,
        tool: name,
        address: url,
        stamp: verdict.stamp,
        step: verdict.step,
        because: verdict.because,
        says: says?.quote ?? null,
        checked: new Date(ranAt).toISOString(),
        receipt: `${site}/tool/${slug}`,
      })),
    );
    return Response.json(
      {
        about: "What free online tools really asked for when a robot did the whole job.",
        meaning: {
          FREE: "The file came back, it works, and nothing was asked for.",
          FREE_BUT: "The file came back, with a catch.",
          WALL: "It asked for something before giving the file, at the step named.",
          COULDNT_TELL: "We don't know. That says nothing bad about the tool.",
          NO_ROBOTS: "The site asks robots to stay out, so we did.",
        },
        reuse: "Free to reuse. Please link to the receipt, because a stamp can change.",
        stamps,
      },
      { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" } },
    );
  }),
});

/** The badge for a tool's own site, such as `/badge/goqr.svg`. */
http.route({
  pathPrefix: "/badge/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const slug = new URL(request.url).pathname.match(/\/badge\/([a-z0-9-]{1,60})\.svg$/)?.[1];
    const found = slug ? await ctx.runQuery(internal.receipts.stamp, { slug }) : null;
    if (!found) return new Response("We don't know this tool.", { status: 404 });
    return new Response(badge(found.now), {
      headers: {
        "content-type": "image/svg+xml",
        "cache-control": "public, max-age=3600",
        "access-control-allow-origin": "*",
      },
    });
  }),
});

/** One short answer for anyone who wants to know if the robots still go out. */
http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async (ctx) => {
    const last = await ctx.runQuery(internal.runs.lastStart);
    const fresh = last !== null && Date.now() - last < 26 * 60 * MINUTE;
    return Response.json(
      { ok: fresh, lastRun: last && new Date(last).toISOString() },
      { status: fresh ? 200 : 503, headers: { "cache-control": "public, max-age=60" } },
    );
  }),
});

export default http;
