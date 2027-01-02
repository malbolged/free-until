import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { understand } from "./lib/ask";
import { commandIn } from "./lib/command";
import { bullets, plain } from "./lib/reply";
import { stampText } from "./lib/stamps";
import { openTools } from "./runs";

/** More than this is a mistake or a misuse, and every one of them is a message some day. */
const MOST = 30;
const unique = (tools: Doc<"tools">[]) => [...new Set(tools.map(({ name }) => plain(name)))];
const names = (tools: Doc<"tools">[]) => new Intl.ListFormat("en-GB").format(unique(tools));

/** Does what a chat command says, and answers what to reply. Null when it is a normal question. */
export const handle = internalMutation({
  args: { chat: v.string(), text: v.string() },
  handler: async (ctx, { chat, text }): Promise<string | null> => {
    const command = commandIn(text);
    if (!command) return null;
    const mine = await ctx.db
      .query("follows")
      .withIndex("by_chat", (q) => q.eq("chat", chat))
      .take(MOST);

    if (command.kind === "forget") {
      await drop(ctx, mine);
      return "Done. I have deleted everything I kept about this chat.";
    }
    const open = await openTools(ctx);
    if (command.kind === "following") {
      const followed = open.filter(({ _id }) => mine.some(({ toolId }) => toolId === _id));
      return followed.length
        ? `**You follow**\n\n${bullets(unique(followed))}\n\nTo stop one, send /unfollow and its name.\nTo stop all, tap /forget.`
        : "You don’t follow any tool yet.\n\nSend /follow and a name, like “/follow goQR.me”.";
    }

    const named = command.kind === "follow-slug" ? [command.slug] : namedIn(command.text, open);
    const found = open.filter(({ slug }) => named.includes(slug));
    if (!found.length) {
      return "I don’t know that tool.\n\nSend the name of one we have checked, like “/follow goQR.me”.";
    }
    const known = mine.filter(({ toolId }) => found.some(({ _id }) => _id === toolId));
    if (command.kind === "unfollow") {
      await drop(ctx, known);
      return `Done. You won’t hear from me about ${names(found)} any more.`;
    }
    const fresh = found.filter(({ _id }) => !known.some(({ toolId }) => toolId === _id));
    if (mine.length + fresh.length > MOST) return `I can follow ${MOST} tools for you at most.`;
    for (const { _id } of fresh) await ctx.db.insert("follows", { chat, toolId: _id });
    return `🔔 I’ll write to you when the stamp of **${names(found)}** changes, and only then.\n\nI keep nothing but the number of this chat. /forget deletes it.`;
  },
});

function namedIn(text: string, tools: Doc<"tools">[]): string[] {
  const question = understand(
    text,
    tools.map((tool) => ({ ...tool, job: "" })),
  );
  return question.kind === "tools" ? question.slugs : [];
}

async function drop(ctx: MutationCtx, follows: Doc<"follows">[]) {
  for (const { _id } of follows) await ctx.db.delete("follows", _id);
}

/** Writes to everyone who follows a tool. Only called once its new stamp is public. */
export async function tellFollowers(
  ctx: MutationCtx,
  tool: Doc<"tools">,
  before: Doc<"verdicts">,
  now: Doc<"verdicts">,
) {
  const follows = await ctx.db
    .query("follows")
    .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
    .take(500);
  if (!follows.length) return;
  const text = [
    `**${plain(tool.name)} changed**`,
    `It was ${stampText(before).toLowerCase()}, and now it is **${stampText(now).toLowerCase()}**.\n${plain(now.because)}`,
    `[See the receipt](${process.env.CONVEX_SITE_URL ?? ""}/tool/${tool.slug})`,
  ].join("\n\n");
  const chats = follows.map(({ chat }) => chat);
  for (let at = 0; at < chats.length; at += 25) {
    await ctx.scheduler.runAfter(at * 100, internal.photon.tell, {
      chats: chats.slice(at, at + 25),
      text,
    });
  }
}

/** Someone blocked the bot, so nothing about them is kept. */
export const gone = internalMutation({
  args: { chat: v.string() },
  handler: async (ctx, { chat }) => {
    const follows = await ctx.db
      .query("follows")
      .withIndex("by_chat", (q) => q.eq("chat", chat))
      .take(MOST);
    await drop(ctx, follows);
  },
});
