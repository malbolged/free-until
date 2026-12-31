import { DAY, HOUR, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import { action } from "./_generated/server";
import { hear, LONGEST_SOUND } from "./lib/hear";

const limits = new RateLimiter(components.rateLimiter, {
  voicePerVisitor: { kind: "token bucket", rate: 15, period: HOUR },
  voicePerDay: { kind: "fixed window", rate: 300, period: DAY },
});

/** Turns a visitor's short recording into words. We never store the sound or the words. */
export const listen = action({
  args: { visitor: v.string(), sound: v.bytes(), type: v.string() },
  handler: async (ctx, { visitor, sound, type }): Promise<string> => {
    if (!/^[0-9a-f-]{36}$/.test(visitor)) throw new ConvexError("Bad visitor id");
    if (!/^audio\/(webm|mp4|ogg|wav)\b/.test(type) || sound.byteLength > LONGEST_SOUND) {
      throw new ConvexError("We can't play that recording. Please type instead.");
    }
    const mine = await limits.limit(ctx, "voicePerVisitor", { key: visitor });
    const all = await limits.limit(ctx, "voicePerDay");
    if (!mine.ok || !all.ok) {
      throw new ConvexError("Our ears need a rest. Please type instead.");
    }
    const text = await hear(sound, type);
    if (!text) throw new ConvexError("We didn't hear anything. Try again, or type it.");
    return text;
  },
});
