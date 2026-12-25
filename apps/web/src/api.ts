/** A refusal from the server, with its code. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`The server answered ${status}`);
    this.status = status;
  }
}

type Options = { method?: string; body?: unknown; headers?: Record<string, string> };

/** Asks the server for something, and throws if it says no. */
export async function call<T>(path: string, { method = "GET", body, headers }: Options = {}): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: { ...headers, ...(body !== undefined && { "Content-Type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as T;
}
