import type { NextApiRequest, NextApiResponse } from "next";
import type { Place } from "@/types/bus";

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: { name?: string; street?: string; district?: string; city?: string; county?: string; state?: string; country?: string };
};

// Results are biased towards Kolkata, where the demo routes run.
const BIAS = { lat: 22.5, lon: 88.36 };

export default async function handler(req: NextApiRequest, res: NextApiResponse<Place[] | { error: string }>) {
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 120) : "";
  if (q.length < 2) return res.status(200).json([]);

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en&lat=${BIAS.lat}&lon=${BIAS.lon}`;
    const upstream = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!upstream.ok) throw new Error(`Photon answered ${upstream.status}`);
    const data = (await upstream.json()) as { features?: PhotonFeature[] };

    const places: Place[] = [];
    const seen = new Set<string>();
    for (const f of data.features ?? []) {
      const coords = f.geometry?.coordinates;
      const p = f.properties ?? {};
      const label = p.name || p.street;
      if (!coords || !label) continue;
      const detail = [p.district, p.city || p.county, p.state, p.country].filter((v, i, a) => v && v !== label && a.indexOf(v) === i).join(", ");
      const key = `${label}|${detail}`;
      if (seen.has(key)) continue;
      seen.add(key);
      places.push({ label, detail, coords });
    }

    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json(places);
  } catch (error) {
    console.error("Place search failed:", error);
    return res.status(502).json({ error: "Place search is unavailable right now." });
  }
}
