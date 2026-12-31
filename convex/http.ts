import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { httpRouter } from "convex/server";
import { components, internal } from "./_generated/api";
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

export default http;
