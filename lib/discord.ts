import { z } from "zod";

const snowflake = /^[0-9]{17,20}$/;
const discordHosts = new Set(["discord.com", "canary.discord.com", "ptb.discord.com", "discordapp.com"]);

export const ticketInput = z.object({
  message_link: z.string().max(500).describe("Discord link copied from a message in an allowed ticket."),
  limit: z.number().int().min(1).max(20).optional().describe("Total messages to read around the linked message. Defaults to 8."),
});

export class TicketReadError extends Error {}

export function parseMessageLink(link: string) {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    throw new TicketReadError("Copy an individual Discord message link and try again.");
  }
  const ids = url.pathname.match(/^\/channels\/([0-9]{17,20})\/([0-9]{17,20})\/([0-9]{17,20})\/?$/);
  if (!ids || url.protocol !== "https:" || !discordHosts.has(url.hostname) || url.port || url.username || url.password) {
    throw new TicketReadError("Use an individual message link from a Discord server ticket.");
  }
  const [, serverId, channelId, messageId] = ids;
  return { serverId, channelId, messageId };
}

const message = z.object({
  id: z.string().regex(snowflake),
  timestamp: z.string(),
  author: z.object({
    username: z.string(),
    global_name: z.string().nullable().optional(),
    bot: z.boolean().optional(),
  }),
  content: z.string(),
  embeds: z.array(z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    fields: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
  })).optional(),
});

export async function readTicketMessages(
  input: z.infer<typeof ticketInput>,
  env = process.env,
  request: typeof fetch = fetch,
) {
  const { message_link, limit = 8 } = ticketInput.parse(input);
  const { serverId, channelId, messageId } = parseMessageLink(message_link);
  const configuredServer = env.DISCORD_SERVER_ID?.trim();
  const channels = (env.DISCORD_ALLOWED_CHANNEL_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  const token = env.DISCORD_READER_BOT_TOKEN?.trim();

  if (!configuredServer || !snowflake.test(configuredServer) || !token ||
      !channels.length || !channels.every((id) => snowflake.test(id))) {
    throw new TicketReadError("Set the Discord reader token, server ID, and allowed channel IDs in the deployment.");
  }
  if (serverId !== configuredServer || !channels.includes(channelId)) {
    throw new TicketReadError("This Discord ticket is outside the configured allowlist.");
  }

  const api = new URL(`https://discord.com/api/v10/channels/${channelId}/messages`);
  api.searchParams.set("around", messageId);
  api.searchParams.set("limit", String(limit));
  let response: Response;
  try {
    response = await request(api, {
      headers: { Authorization: `Bot ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new TicketReadError("Discord could not be reached. Try again shortly.");
  }
  if (response.status === 401) throw new TicketReadError("Discord rejected the reader bot token.");
  if (response.status === 403 || response.status === 404) {
    throw new TicketReadError("The reader bot could not access that ticket. Check View Channel and Read Message History.");
  }
  if (response.status === 429) throw new TicketReadError("Discord is rate limiting the reader. Try again shortly.");
  if (!response.ok) throw new TicketReadError("Discord returned an error while reading the ticket.");

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new TicketReadError("Discord returned an unreadable response.");
  }
  const messages = z.array(message).safeParse(payload);
  if (!messages.success) throw new TicketReadError("Discord returned unexpected message data.");
  if (!messages.data.some((entry) => entry.id === messageId)) {
    throw new TicketReadError("The linked message was not returned. Check that it still exists and the bot can read the ticket history.");
  }

  return messages.data
    .sort((a, b) => a.id.length - b.id.length || a.id.localeCompare(b.id))
    .map((entry) => ({
      author: entry.author.global_name || entry.author.username,
      bot: entry.author.bot ?? false,
      timestamp: entry.timestamp,
      link: `https://discord.com/channels/${serverId}/${channelId}/${entry.id}`,
      text: entry.content,
      embeds: entry.embeds?.flatMap((embed) => {
        const lines = [embed.title, embed.description];
        for (const field of embed.fields ?? []) lines.push(`${field.name}\n${field.value}`);
        const text = lines.filter(Boolean).join("\n");
        return text ? [text.slice(0, 3000)] : [];
      }).slice(0, 2),
    }));
}
