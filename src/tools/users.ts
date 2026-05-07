import { z } from "zod";
import type { MondayClient } from "../monday-client.js";

export const userTools = (client: MondayClient) => ({
  list_users: {
    description: "List all users in the Monday.com account",
    inputSchema: z.object({
      limit: z.number().int().min(1).max(200).default(50).describe("Max users to return"),
      kind: z
        .enum(["all", "non_guests", "guests", "non_pending"])
        .default("non_guests")
        .describe("Filter by user type"),
    }),
    handler: async (args: { limit: number; kind: string }) => {
      const data = await client.query<{ users: User[] }>(
        `query($limit: Int, $kind: UserKind) {
          users(limit: $limit, kind: $kind) {
            id name email title is_admin is_guest enabled
            teams { id name }
          }
        }`,
        { limit: args.limit, kind: args.kind }
      );
      return data.users;
    },
  },

  get_user: {
    description: "Get details of a specific user by ID",
    inputSchema: z.object({
      user_id: z.string().describe("The user ID"),
    }),
    handler: async (args: { user_id: string }) => {
      const data = await client.query<{ users: User[] }>(
        `query($ids: [ID!]) {
          users(ids: $ids) {
            id name email title is_admin is_guest enabled created_at
            teams { id name }
          }
        }`,
        { ids: [args.user_id] }
      );
      return data.users[0] ?? null;
    },
  },

  get_me: {
    description: "Get the current authenticated user's profile",
    inputSchema: z.object({}),
    handler: async () => {
      const data = await client.query<{ me: User }>(
        `query {
          me { id name email title is_admin enabled created_at teams { id name } }
        }`
      );
      return data.me;
    },
  },

  list_teams: {
    description: "List all teams in the Monday.com account",
    inputSchema: z.object({}),
    handler: async () => {
      const data = await client.query<{ teams: Team[] }>(
        `query {
          teams { id name picture_url users { id name email } }
        }`
      );
      return data.teams;
    },
  },

  get_team: {
    description: "Get details of a specific team including its members",
    inputSchema: z.object({
      team_id: z.string().describe("The team ID"),
    }),
    handler: async (args: { team_id: string }) => {
      const data = await client.query<{ teams: Team[] }>(
        `query($ids: [ID!]) {
          teams(ids: $ids) {
            id name picture_url
            users { id name email title is_admin }
          }
        }`,
        { ids: [args.team_id] }
      );
      return data.teams[0] ?? null;
    },
  },
});

interface User {
  id: string;
  name: string;
  email: string;
  title?: string;
  is_admin?: boolean;
  is_guest?: boolean;
  enabled?: boolean;
  created_at?: string;
  teams?: { id: string; name: string }[];
}

interface Team {
  id: string;
  name: string;
  picture_url?: string;
  users?: User[];
}
