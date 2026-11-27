import type { McpAuthOptions } from "@clerk/mcp-tools/next";

export const mcpAuthOptions = {
  resourceUrl:
    process.env.MCP_RESOURCE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/mcp`
      : "http://localhost:3000/mcp"),
  requiredScopes: ["profile"],
  discoverable: false,
} satisfies McpAuthOptions;
