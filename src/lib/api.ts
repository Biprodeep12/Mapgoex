// Small fetch helper for the app's own API routes.
import { auth } from "@/firebase/firebase";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface Options {
  method?: "GET" | "POST";
  body?: unknown;
  /** Send the signed-in user's token. */
  authed?: boolean;
  signal?: AbortSignal;
}

export async function api<T>(url: string, { method = "GET", body, authed, signal }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (authed) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new ApiError("Please sign in first.", 401);
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError("You seem to be offline. Check your connection and try again.", 0);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error || "Something went wrong. Please try again.", res.status);
  return data as T;
}
