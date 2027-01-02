"use node";
import { createHmac } from "node:crypto";
import {
  type AnyPlatformDef,
  type Message,
  markdown,
  type PlatformProviderConfig,
  type Space,
  Spectrum,
} from "@spectrum-ts/core";
import { RawInboundEvent } from "@photon-ai/proto/photon/fusor/v1/inbound";
import { telegram } from "@spectrum-ts/telegram";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { type ActionCtx, internalAction } from "./_generated/server";
import { hear, LONGEST_SOUND } from "./lib/hear";
import { COMMANDS, HELP, jobList, reply } from "./lib/reply";
import { reportChat, span } from "./sentry";

function botToken(): string {
  const token = process.env.SPECTRUM_TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("SPECTRUM_TELEGRAM_BOT_TOKEN is not set");
  return token;
}

/** Telegram sends this word back with every message, so nobody else can pretend to be Telegram. */
const secretWord = () => createHmac("sha256", botToken()).update("free-until").digest("hex");

/**
 * Photon's agent, in direct mode. With a project id it would wait for messages on an open
 * connection instead, and a Convex function can't stay open.
 */
async function agent() {
  process.env.SPECTRUM_PROJECT_ID = "";
  process.env.SPECTRUM_PROJECT_SECRET = "";
  const chat = telegram.config({ botToken: botToken(), webhookSecret: secretWord() });
  return await Spectrum({
    // The two packages describe optional fields differently, but it is the same thing.
    providers: [chat as unknown as PlatformProviderConfig<AnyPlatformDef>],
    options: { logLevel: "error" },
  });
}

/** Handles one Telegram message, and answers in the same chat. Messages are not stored. */
export const receive = internalAction({
  args: { word: v.string(), body: v.bytes() },
  handler: async (ctx, { word, body }): Promise<number> => {
    const app = await agent();
    try {
      let started: (work: Promise<void>) => void;
      const work = new Promise<Promise<void>[]>((resolve) => {
        started = (answered) => resolve([answered]);
        // Something we can't answer, such as "a member joined", never starts any work.
        setTimeout(() => resolve([]), 2000);
      });
      const { status } = await app.webhook(
        { body: envelope(word, new Uint8Array(body)), headers: {} },
        (space, message) => started(answer(ctx, space, message)),
      );
      if (status >= 300) return status;
      // A failed reply is reported, not retried: Telegram would send the message again and again.
      await Promise.all(await work).catch(reportChat);
      return status;
    } finally {
      await app.stop();
    }
  },
});

/** Photon reads messages in the shape its own servers pass them on. */
function envelope(word: string, body: Uint8Array): Uint8Array {
  const head = `POST /telegram HTTP/1.1\r\nx-telegram-bot-api-secret-token: ${word}\r\n\r\n`;
  return RawInboundEvent.encode(
    RawInboundEvent.fromPartial({
      eventId: crypto.randomUUID(),
      platform: "telegram",
      receivedAt: new Date(),
      rawRequest: Buffer.concat([Buffer.from(head), body]),
    }),
  ).finish();
}

async function answer(ctx: ActionCtx, space: Space, message: Message) {
  const text = await wordsOf(message);
  if (text === null) return;
  const done = await ctx.runMutation(internal.follows.handle, { chat: space.id, text });
  if (done) {
    await space.send(markdown(done));
    return;
  }
  const site = process.env.CONVEX_SITE_URL ?? "";
  if (/^\/jobs\b/i.test(text)) {
    await space.send(markdown(jobList(await ctx.runQuery(internal.receipts.tally, {}), site)));
    return;
  }
  const found = await ctx.runQuery(api.ask.answer, { text });
  await span("photon.reply", found.kind, async () => {
    await space.send(markdown(text.startsWith("/") ? HELP : reply(found, site)));
  });
}

/** What the message says. A voice message goes through AssemblyAI first. */
async function wordsOf({ content }: Message): Promise<string | null> {
  if (content.type === "text") return content.text;
  if (content.type !== "voice" || (content.size ?? 0) > LONGEST_SOUND) return "";
  const sound = await content.read();
  const { buffer, byteOffset, byteLength } = sound;
  return await hear(
    buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer,
    content.mimeType,
  );
}

/** Writes to chats that asked to hear about a tool. */
export const tell = internalAction({
  args: { chats: v.array(v.string()), text: v.string() },
  handler: async (ctx, { chats, text }) => {
    const app = await agent();
    try {
      for (const chat of chats) {
        try {
          const space = await telegram(app as never).space.get(chat);
          await space.send(markdown(text));
        } catch (error) {
          // Telegram says 403 when someone blocked the bot or deleted their account.
          if (/403|blocked|deactivated|chat not found/i.test(String(error))) {
            await ctx.runMutation(internal.follows.gone, { chat });
          } else {
            await reportChat(error);
          }
        }
      }
    } finally {
      await app.stop();
    }
  },
});

/** Points the bot at this deployment. Development and production share it, so only one can answer. */
export const connect = internalAction({
  args: {},
  handler: async (): Promise<string> => {
    const url = `${process.env.CONVEX_SITE_URL}/api/photon`;
    const response = await fetch(`https://api.telegram.org/bot${botToken()}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, secret_token: secretWord(), allowed_updates: ["message"] }),
    });
    if (!response.ok) throw new Error(`Telegram answered ${response.status}`);
    const named = await fetch(`https://api.telegram.org/bot${botToken()}/setMyCommands`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commands: COMMANDS }),
    });
    if (!named.ok) throw new Error(`Telegram answered ${named.status}`);
    return url;
  },
});
