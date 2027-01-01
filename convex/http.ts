import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { httpRouter } from "convex/server";
import { api, components, internal } from "./_generated/api";
import { httpAction } from "./_generated/server";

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

export default http;
