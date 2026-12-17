// Server-only. Confirms a Firebase ID token with Google and returns who it belongs to.
import type { NextApiRequest } from "next";

export interface AuthedUser {
  uid: string;
  name: string;
  photo: string;
}

const seen = new Map<string, { at: number; user: AuthedUser }>();
const SEEN_TTL = 5 * 60 * 1000;

export async function verifyUser(req: NextApiRequest): Promise<AuthedUser | null> {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!token || !apiKey) return null;

  const cached = seen.get(token);
  if (cached && Date.now() - cached.at < SEEN_TTL) return cached.user;

  try {
    // Local testing only: the same emulator the browser signs in against.
    const emulator = process.env.NODE_ENV !== "production" ? process.env.NEXT_PUBLIC_AUTH_EMULATOR_URL : undefined;
    const base = emulator ? `${emulator.replace(/\/$/, "")}/identitytoolkit.googleapis.com` : "https://identitytoolkit.googleapis.com";
    const res = await fetch(`${base}/v1/accounts:lookup?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { users?: Array<{ localId?: string; displayName?: string; photoUrl?: string; email?: string }> };
    const found = data.users?.[0];
    if (!found?.localId) return null;
    const user: AuthedUser = {
      uid: found.localId,
      name: found.displayName || found.email?.split("@")[0] || "Rider",
      photo: found.photoUrl || "",
    };
    if (seen.size > 500) seen.clear();
    seen.set(token, { at: Date.now(), user });
    return user;
  } catch {
    return null;
  }
}
