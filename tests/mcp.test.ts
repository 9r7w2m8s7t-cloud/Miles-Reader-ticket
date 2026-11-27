import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveResourceUrl } from "../lib/mcp.ts";

const env = { NODE_ENV: "test" as const };
const railway = "ticket-reader.up.railway.app";
const endpoint = `https://${railway}/mcp`;

test("normalizes a Railway homepage and keeps the MCP path stable", () => {
  assert.equal(resolveResourceUrl({ ...env, MCP_RESOURCE_URL: `https://${railway}/` }), endpoint);
  assert.equal(resolveResourceUrl({ ...env, MCP_RESOURCE_URL: `${endpoint}/` }), endpoint);
  assert.equal(resolveResourceUrl({ ...env, MCP_RESOURCE_URL: endpoint }), endpoint);
});

test("selects the host-provided production URL or the local development URL", () => {
  assert.equal(resolveResourceUrl({ ...env, RAILWAY_PUBLIC_DOMAIN: railway }), endpoint);
  assert.equal(resolveResourceUrl({ ...env, VERCEL_PROJECT_PRODUCTION_URL: "reader.vercel.app" }),
    "https://reader.vercel.app/mcp");
  assert.equal(resolveResourceUrl(env), "http://localhost:3000/mcp");
});

test("rejects an insecure production URL or an unrelated path", () => {
  assert.throws(() => resolveResourceUrl({ ...env, MCP_RESOURCE_URL: `http://${railway}` }), /HTTPS/);
  assert.throws(() => resolveResourceUrl({ ...env, MCP_RESOURCE_URL: `https://${railway}/other` }), /HTTPS/);
});
