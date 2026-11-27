import type { McpAuthOptions } from "@clerk/mcp-tools/next";

export function resolveResourceUrl(env = process.env): string {
  const hostname = env.RAILWAY_PUBLIC_DOMAIN?.trim() || env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const value = env.MCP_RESOURCE_URL?.trim() || (hostname ? `https://${hostname}` : "http://localhost:3000");
  const url = new URL(value);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash ||
      !["/", "/mcp", "/mcp/"].includes(url.pathname)) {
    throw new Error("MCP_RESOURCE_URL must be the reader's HTTPS homepage or its /mcp endpoint.");
  }
  url.pathname = "/mcp";
  return url.href;
}

export const mcpAuthOptions = {
  resourceUrl: resolveResourceUrl(),
  requiredScopes: ["profile"],
  discoverable: false,
} satisfies McpAuthOptions;
