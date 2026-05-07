#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MondayClient } from "./monday-client.js";
import { boardTools } from "./tools/boards.js";
import { itemTools } from "./tools/items.js";
import { columnTools } from "./tools/columns.js";
import { userTools } from "./tools/users.js";

const token = process.env.MONDAY_API_TOKEN;
if (!token) {
  console.error("Error: MONDAY_API_TOKEN environment variable is required");
  process.exit(1);
}

const client = new MondayClient(token);
const server = new McpServer({
  name: "monday-mcp",
  version: "1.0.0",
});

type ToolMap = Record<
  string,
  {
    description: string;
    inputSchema: z.ZodObject<z.ZodRawShape>;
    handler: (args: Record<string, unknown>) => Promise<unknown>;
  }
>;

function registerTools(tools: ToolMap) {
  for (const [name, tool] of Object.entries(tools)) {
    server.tool(
      name,
      tool.description,
      tool.inputSchema.shape,
      async (args) => {
        try {
          const result = await tool.handler(args as Record<string, unknown>);
          return {
            content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
          };
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return {
            content: [{ type: "text" as const, text: `Error: ${message}` }],
            isError: true,
          };
        }
      }
    );
  }
}

registerTools(boardTools(client) as unknown as ToolMap);
registerTools(itemTools(client) as unknown as ToolMap);
registerTools(columnTools(client) as unknown as ToolMap);
registerTools(userTools(client) as unknown as ToolMap);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Monday.com MCP server running on stdio");
