import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMessageLink, readTicketMessages } from "../lib/discord.ts";

const serverId = "123456789012345678";
const channelId = "234567890123456789";
const messageId = "345678901234567891";
const previousId = "345678901234567890";
const messageLink = `https://discord.com/channels/${serverId}/${channelId}/${messageId}`;
const env = {
  NODE_ENV: "test" as const,
  DISCORD_READER_BOT_TOKEN: "test-bot-token",
  DISCORD_SERVER_ID: serverId,
  DISCORD_ALLOWED_CHANNEL_IDS: channelId,
};

test("parses a Discord message link without converting its IDs to numbers", () => {
  assert.deepEqual(parseMessageLink(messageLink), { serverId, channelId, messageId });
  assert.throws(() => parseMessageLink(`https://example.com/channels/${serverId}/${channelId}/${messageId}`));
  assert.throws(() => parseMessageLink(`https://discord.com/channels/${serverId}/${channelId}`));
});

test("calls Discord only for the configured server and channels", async () => {
  const request: typeof fetch = async () => {
    assert.fail("Discord must not be called");
  };
  await assert.rejects(readTicketMessages({ message_link: messageLink }, {
    ...env, DISCORD_ALLOWED_CHANNEL_IDS: "999999999999999999",
  }, request), /outside the configured allowlist/);
  await assert.rejects(readTicketMessages({ message_link: messageLink }, {
    ...env, DISCORD_SERVER_ID: "999999999999999999",
  }, request), /outside the configured allowlist/);
  await assert.rejects(readTicketMessages({ message_link: messageLink }, {
    ...env, DISCORD_ALLOWED_CHANNEL_IDS: "",
  }, request), /Set the Discord reader token/);
});

test("returns the ticket exchange in chronological order with bot embeds", async () => {
  const timestamp = "2026-11-27T18:00:00Z";
  const request: typeof fetch = async (url, init) => {
    assert.equal(String(url),
      `https://discord.com/api/v10/channels/${channelId}/messages?around=${messageId}&limit=8`);
    assert.equal(init?.method ?? "GET", "GET");
    assert.equal(init?.cache, "no-store");
    return Response.json([
      { id: messageId, timestamp, author: { username: "Miles", bot: true }, content: "",
        embeds: [{ title: "Miles reply", description: "Which kind of key do you need?" }] },
      { id: previousId, timestamp, author: { username: "User" }, content: "Can you make a key?" },
    ]);
  };
  const result = await readTicketMessages({ message_link: messageLink }, env, request);
  assert.deepEqual(result.map(({ author, bot }) => [author, bot]), [["User", false], ["Miles", true]]);
  assert.equal(result[0].text, "Can you make a key?");
  assert.equal(result[1].link, messageLink);
  assert.deepEqual(result[1].embeds, ["Miles reply\nWhich kind of key do you need?"]);
});

test("explains Discord permissions and missing linked messages without returning surrounding messages", async () => {
  const input = { message_link: messageLink };
  await assert.rejects(readTicketMessages(input, env, async () => new Response(null, { status: 403 })),
    /Check View Channel and Read Message History/);
  await assert.rejects(readTicketMessages(input, env, async () => Response.json([])),
    /The linked message was not returned/);
});
