#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { handleValidateSchema } from "./tools/validate-schema.js";

const server = new McpServer({
  name: "schema-validator",
  version: "1.0.0",
}, {
  capabilities: { tools: {} },
});

server.registerTool(
  "validate_schema",
  {
    title: "Validate Schema",
    description: "Validates JSON schemas and detects breaking changes between versions",
    inputSchema: {
      schema_old: z.string().optional().describe("The old/previous JSON schema version"),
      schema_new: z.string().describe("The new JSON schema to validate"),
      mode: z.string().optional().describe("Validation mode (e.g. 'strict', 'lenient')"),
    },
  },
  async (input) => {
    try {
      const result = await handleValidateSchema(input);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }] };
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("schema-validator MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
