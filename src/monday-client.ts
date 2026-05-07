export class MondayClient {
  private readonly apiUrl = "https://api.monday.com/v2";
  private readonly token: string;

  constructor(token: string) {
    this.token = token;
  }

  async query<T = unknown>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const response = await fetch(this.apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.token,
        "API-Version": "2024-01",
      },
      body: JSON.stringify({ query, variables }),
    });

    if (!response.ok) {
      throw new Error(`Monday.com API error: ${response.status} ${response.statusText}`);
    }

    const result = (await response.json()) as { data?: T; errors?: { message: string }[] };

    if (result.errors?.length) {
      throw new Error(result.errors.map((e) => e.message).join("; "));
    }

    return result.data as T;
  }
}
