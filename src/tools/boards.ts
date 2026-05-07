import { z } from "zod";
import type { MondayClient } from "../monday-client.js";

export const boardTools = (client: MondayClient) => ({
  list_boards: {
    description: "List all accessible Monday.com boards",
    inputSchema: z.object({
      limit: z.number().int().min(1).max(100).default(25).describe("Max number of boards to return"),
      page: z.number().int().min(1).default(1).describe("Page number for pagination"),
    }),
    handler: async (args: { limit: number; page: number }) => {
      const data = await client.query<{ boards: Board[] }>(
        `query($limit: Int, $page: Int) {
          boards(limit: $limit, page: $page, order_by: created_at) {
            id name description state board_kind
            owner { id name email }
          }
        }`,
        { limit: args.limit, page: args.page }
      );
      return data.boards;
    },
  },

  get_board: {
    description: "Get a board by ID including its columns and groups",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
    }),
    handler: async (args: { board_id: string }) => {
      const data = await client.query<{ boards: Board[] }>(
        `query($ids: [ID!]) {
          boards(ids: $ids) {
            id name description state board_kind
            owner { id name email }
            columns { id title type settings_str }
            groups { id title color }
          }
        }`,
        { ids: [args.board_id] }
      );
      return data.boards[0] ?? null;
    },
  },

  create_board: {
    description: "Create a new Monday.com board",
    inputSchema: z.object({
      name: z.string().describe("Board name"),
      kind: z.enum(["public", "private", "share"]).default("public").describe("Board visibility"),
      description: z.string().optional().describe("Board description"),
    }),
    handler: async (args: { name: string; kind: string; description?: string }) => {
      const data = await client.query<{ create_board: Board }>(
        `mutation($name: String!, $kind: BoardKind!, $description: String) {
          create_board(board_name: $name, board_kind: $kind, description: $description) {
            id name description state board_kind
          }
        }`,
        { name: args.name, kind: args.kind, description: args.description }
      );
      return data.create_board;
    },
  },

  delete_board: {
    description: "Delete a Monday.com board by ID",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID to delete"),
    }),
    handler: async (args: { board_id: string }) => {
      const data = await client.query<{ delete_board: { id: string } }>(
        `mutation($id: ID!) { delete_board(board_id: $id) { id } }`,
        { id: args.board_id }
      );
      return data.delete_board;
    },
  },
});

interface Board {
  id: string;
  name: string;
  description?: string;
  state?: string;
  board_kind?: string;
  owner?: { id: string; name: string; email: string };
  columns?: { id: string; title: string; type: string; settings_str?: string }[];
  groups?: { id: string; title: string; color?: string }[];
}
