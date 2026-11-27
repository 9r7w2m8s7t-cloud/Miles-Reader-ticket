# Miles Ticket Reader

A read-only Discord connector for ChatGPT. Give it a link to a message in an approved ticket and it reads the surrounding exchange, including Miles's embedded replies.

## 1. Prepare the Discord reader

Use a bot from the Discord Developer Portal with **Message Content Intent** enabled. Give it **View Channel** and **Read Message History** in the ticket channels you want to inspect. Private tickets may need a permission override for the reader bot or its role.

Copy a Discord message link. In `https://discord.com/channels/SERVER_ID/CHANNEL_ID/MESSAGE_ID`, the first number is the server ID and the second is the ticket channel ID. [Discord bot setup](https://docs.discord.com/developers/quick-start/getting-started)

## 2. Import into Vercel

Create a Clerk application for sign-in. In its dashboard, create or select the Clerk user you want to authorize and copy their user ID, which starts with `user_`. Use Clerk's **API keys** page for the other two Clerk values.

In Vercel, choose **Add New → Project** and import **Miles-Reader-ticket**. Use the **Next.js** preset and **Node.js 24.x**. Add these values under **Environment Variables** for Production.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key |
| `CLERK_SECRET_KEY` | Clerk secret key |
| `MILES_CLERK_USER_ID` | Clerk user ID authorized to read tickets |
| `DISCORD_READER_BOT_TOKEN` | Token for the Discord reader bot |
| `DISCORD_SERVER_ID` | Discord server ID from the message link |
| `DISCORD_ALLOWED_CHANNEL_IDS` | One or more comma-separated ticket channel IDs |

Deploy the project. The connector is at its stable production URL followed by `/mcp`, for example `https://your-project.vercel.app/mcp`. If you use a custom domain or Vercel's system environment variables are disabled, set `MCP_RESOURCE_URL` to that exact endpoint and redeploy. When you add another ticket later, update the channel allowlist and redeploy.

If you deploy on Railway, add the same variables to the reader service. Railway's generated public domain is used by default. The reader also accepts its homepage as `MCP_RESOURCE_URL` and appends `/mcp` automatically.

## 3. Set up sign-in and connect ChatGPT

1. In Clerk, open **Agents → MCP servers → Add MCP server**. Register the exact production `/mcp` URL.
2. In Clerk's OAuth application settings, allow client onboarding by Client ID Metadata Documents and enable Dynamic Client Registration if your ChatGPT setup requires it. Keep the audience claim enabled and set `profile` as a default scope. [Clerk MCP setup](https://clerk.com/docs/nextjs/guides/ai/mcp/build-mcp-server)
3. In ChatGPT web, open **Plugins → + → Add custom MCP server**. Use **Miles Ticket Reader** as the name, enter the same URL, and choose **OAuth**. Sign in with the authorized Clerk account. [ChatGPT MCP setup](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)
4. Paste a Discord link to one of Miles's replies and ask, “Read my message and Miles's reply around this link.” Add a second test using a channel outside the allowlist to verify that the connector rejects it.

## Local checks

Use Node.js 24, then run `npm ci`, `npm test`, `npm run typecheck`, and `npm run build`. For local development, copy `.env.example` to `.env.local`, fill it in with development credentials, and run `npm run dev`.
