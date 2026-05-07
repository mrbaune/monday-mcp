import { z } from "zod";
import type { MondayClient } from "../monday-client.js";

export const itemTools = (client: MondayClient) => ({
  get_items: {
    description: "List items on a Monday.com board",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
      limit: z.number().int().min(1).max(500).default(50).describe("Max items to return"),
      group_id: z.string().optional().describe("Filter to a specific group/section"),
    }),
    handler: async (args: { board_id: string; limit: number; group_id?: string }) => {
      const data = await client.query<{ boards: { items_page: ItemPage }[] }>(
        `query($ids: [ID!], $limit: Int, $groupIds: [String]) {
          boards(ids: $ids) {
            items_page(limit: $limit, query_params: {
              rules: $groupIds != null ? [{ column_id: "group", compare_value: $groupIds }] : []
            }) {
              cursor
              items {
                id name state created_at updated_at
                group { id title }
                creator { id name email }
              }
            }
          }
        }`,
        { ids: [args.board_id], limit: args.limit }
      );
      // Simpler query without conditional group filter
      const q = `query($ids: [ID!], $limit: Int) {
        boards(ids: $ids) {
          items_page(limit: $limit) {
            cursor
            items {
              id name state created_at updated_at
              group { id title }
              creator { id name email }
            }
          }
        }
      }`;
      const result = await client.query<{ boards: { items_page: ItemPage }[] }>(q, {
        ids: [args.board_id],
        limit: args.limit,
      });
      const board = result.boards[0];
      if (!board) return { items: [], cursor: null };
      let items = board.items_page.items;
      if (args.group_id) {
        items = items.filter((i) => i.group?.id === args.group_id);
      }
      return { items, cursor: board.items_page.cursor };
    },
  },

  get_item: {
    description: "Get a specific item by ID with all column values",
    inputSchema: z.object({
      item_id: z.string().describe("The item ID"),
    }),
    handler: async (args: { item_id: string }) => {
      const data = await client.query<{ items: Item[] }>(
        `query($ids: [ID!]) {
          items(ids: $ids) {
            id name state created_at updated_at
            group { id title }
            board { id name }
            creator { id name email }
            column_values { id text value column { id title type } }
          }
        }`,
        { ids: [args.item_id] }
      );
      return data.items[0] ?? null;
    },
  },

  create_item: {
    description: "Create a new item (row) on a Monday.com board",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
      item_name: z.string().describe("Name/title of the item"),
      group_id: z.string().optional().describe("Group (section) to add the item to"),
      column_values: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Column values as { column_id: value } pairs"),
    }),
    handler: async (args: {
      board_id: string;
      item_name: string;
      group_id?: string;
      column_values?: Record<string, unknown>;
    }) => {
      const data = await client.query<{ create_item: { id: string; name: string } }>(
        `mutation($board_id: ID!, $name: String!, $group_id: String, $column_values: JSON) {
          create_item(
            board_id: $board_id
            item_name: $name
            group_id: $group_id
            column_values: $column_values
          ) { id name }
        }`,
        {
          board_id: args.board_id,
          name: args.item_name,
          group_id: args.group_id,
          column_values: args.column_values ? JSON.stringify(args.column_values) : undefined,
        }
      );
      return data.create_item;
    },
  },

  update_item_name: {
    description: "Rename an item on a Monday.com board",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
      item_id: z.string().describe("The item ID"),
      new_name: z.string().describe("New name for the item"),
    }),
    handler: async (args: { board_id: string; item_id: string; new_name: string }) => {
      const data = await client.query<{ change_simple_column_value: { id: string } }>(
        `mutation($board_id: ID!, $item_id: ID!, $value: String!) {
          change_simple_column_value(
            board_id: $board_id
            item_id: $item_id
            column_id: "name"
            value: $value
          ) { id }
        }`,
        { board_id: args.board_id, item_id: args.item_id, value: args.new_name }
      );
      return data.change_simple_column_value;
    },
  },

  delete_item: {
    description: "Delete an item from a Monday.com board",
    inputSchema: z.object({
      item_id: z.string().describe("The item ID to delete"),
    }),
    handler: async (args: { item_id: string }) => {
      const data = await client.query<{ delete_item: { id: string } }>(
        `mutation($id: ID!) { delete_item(item_id: $id) { id } }`,
        { id: args.item_id }
      );
      return data.delete_item;
    },
  },

  search_items: {
    description: "Search for items by name across a board",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID to search in"),
      query: z.string().describe("Search term to match against item names"),
      limit: z.number().int().min(1).max(100).default(20).describe("Max results"),
    }),
    handler: async (args: { board_id: string; query: string; limit: number }) => {
      const data = await client.query<{ items_by_multiple_column_values: Item[] }>(
        `query($board_id: ID!, $column_id: String!, $column_values: [String!]!, $limit: Int) {
          items_by_multiple_column_values(
            board_id: $board_id
            column_id: $column_id
            column_values: $column_values
            limit: $limit
          ) { id name state group { id title } created_at updated_at }
        }`,
        {
          board_id: args.board_id,
          column_id: "name",
          column_values: [args.query],
          limit: args.limit,
        }
      );
      return data.items_by_multiple_column_values;
    },
  },

  move_item_to_group: {
    description: "Move an item to a different group (section) on the same board",
    inputSchema: z.object({
      item_id: z.string().describe("The item ID"),
      group_id: z.string().describe("The destination group ID"),
    }),
    handler: async (args: { item_id: string; group_id: string }) => {
      const data = await client.query<{ move_item_to_group: { id: string } }>(
        `mutation($item_id: ID!, $group_id: String!) {
          move_item_to_group(item_id: $item_id, group_id: $group_id) { id }
        }`,
        { item_id: args.item_id, group_id: args.group_id }
      );
      return data.move_item_to_group;
    },
  },
});

interface ItemPage {
  cursor: string | null;
  items: Item[];
}

interface Item {
  id: string;
  name: string;
  state?: string;
  created_at?: string;
  updated_at?: string;
  group?: { id: string; title: string };
  board?: { id: string; name: string };
  creator?: { id: string; name: string; email: string };
  column_values?: { id: string; text?: string; value?: string; column: { id: string; title: string; type: string } }[];
}
