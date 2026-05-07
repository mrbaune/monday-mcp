import { z } from "zod";
import type { MondayClient } from "../monday-client.js";

export const columnTools = (client: MondayClient) => ({
  get_board_columns: {
    description: "List all columns defined on a Monday.com board",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
    }),
    handler: async (args: { board_id: string }) => {
      const data = await client.query<{ boards: { columns: Column[] }[] }>(
        `query($ids: [ID!]) {
          boards(ids: $ids) {
            columns { id title type description settings_str }
          }
        }`,
        { ids: [args.board_id] }
      );
      return data.boards[0]?.columns ?? [];
    },
  },

  get_column_values: {
    description: "Get all column values for a specific item",
    inputSchema: z.object({
      item_id: z.string().describe("The item ID"),
      column_ids: z
        .array(z.string())
        .optional()
        .describe("Specific column IDs to fetch (omit for all columns)"),
    }),
    handler: async (args: { item_id: string; column_ids?: string[] }) => {
      const data = await client.query<{ items: { column_values: ColumnValue[] }[] }>(
        `query($ids: [ID!], $column_ids: [String]) {
          items(ids: $ids) {
            column_values(ids: $column_ids) {
              id text value
              column { id title type }
            }
          }
        }`,
        { ids: [args.item_id], column_ids: args.column_ids }
      );
      return data.items[0]?.column_values ?? [];
    },
  },

  change_column_value: {
    description: "Update a column value on an item",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
      item_id: z.string().describe("The item ID"),
      column_id: z.string().describe("The column ID to update"),
      value: z
        .union([z.string(), z.record(z.string(), z.unknown())])
        .describe(
          "New value for the column. Use a string for simple types (text, numbers, status labels). Use an object for complex types (date: {date:'YYYY-MM-DD'}, person: {personsAndTeams:[{id:123,kind:'person'}]}, etc.)"
        ),
    }),
    handler: async (args: {
      board_id: string;
      item_id: string;
      column_id: string;
      value: string | Record<string, unknown>;
    }) => {
      const jsonValue = typeof args.value === "string" ? args.value : JSON.stringify(args.value);
      const data = await client.query<{ change_column_value: { id: string } }>(
        `mutation($board_id: ID!, $item_id: ID!, $column_id: String!, $value: JSON!) {
          change_column_value(
            board_id: $board_id
            item_id: $item_id
            column_id: $column_id
            value: $value
          ) { id }
        }`,
        { board_id: args.board_id, item_id: args.item_id, column_id: args.column_id, value: jsonValue }
      );
      return data.change_column_value;
    },
  },

  change_simple_column_value: {
    description: "Update a simple (text/number/status) column value using a plain string",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
      item_id: z.string().describe("The item ID"),
      column_id: z.string().describe("The column ID"),
      value: z.string().describe("Plain string value (status label, text content, number as string)"),
    }),
    handler: async (args: { board_id: string; item_id: string; column_id: string; value: string }) => {
      const data = await client.query<{ change_simple_column_value: { id: string } }>(
        `mutation($board_id: ID!, $item_id: ID!, $column_id: String!, $value: String!) {
          change_simple_column_value(
            board_id: $board_id
            item_id: $item_id
            column_id: $column_id
            value: $value
          ) { id }
        }`,
        args
      );
      return data.change_simple_column_value;
    },
  },

  create_column: {
    description: "Add a new column to a Monday.com board",
    inputSchema: z.object({
      board_id: z.string().describe("The board ID"),
      title: z.string().describe("Column title"),
      column_type: z
        .enum([
          "text",
          "long_text",
          "numbers",
          "status",
          "dropdown",
          "date",
          "people",
          "email",
          "phone",
          "link",
          "checkbox",
          "rating",
          "timeline",
          "tags",
        ])
        .describe("Column type"),
      description: z.string().optional().describe("Column description"),
    }),
    handler: async (args: { board_id: string; title: string; column_type: string; description?: string }) => {
      const data = await client.query<{ create_column: Column }>(
        `mutation($board_id: ID!, $title: String!, $column_type: ColumnType!, $description: String) {
          create_column(
            board_id: $board_id
            title: $title
            column_type: $column_type
            description: $description
          ) { id title type description }
        }`,
        { board_id: args.board_id, title: args.title, column_type: args.column_type, description: args.description }
      );
      return data.create_column;
    },
  },
});

interface Column {
  id: string;
  title: string;
  type: string;
  description?: string;
  settings_str?: string;
}

interface ColumnValue {
  id: string;
  text?: string;
  value?: string;
  column: { id: string; title: string; type: string };
}
