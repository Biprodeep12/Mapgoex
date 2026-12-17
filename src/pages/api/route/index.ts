import type { NextApiRequest, NextApiResponse } from "next";
import { getBusLine, getDirections } from "@/lib/routing";
import type { Directions, LngLat, TravelProfile } from "@/types/bus";

const PROFILES: TravelProfile[] = ["driving-car", "foot-walking"];

function isLngLat(value: unknown): value is LngLat {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((n) => typeof n === "number" && Number.isFinite(n)) &&
    Math.abs(value[0]) <= 180 &&
    Math.abs(value[1]) <= 90
  );
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<Directions | { error: string }>) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  // busLine: the coordinates are a route's stops in order, and the answer is the road the bus takes.
  const { coordinates, profile = "driving-car", busLine = false } = req.body ?? {};
  if (!Array.isArray(coordinates) || coordinates.length < 2 || coordinates.length > 50 || !coordinates.every(isLngLat)) {
    return res.status(400).json({ error: "coordinates must be 2 to 50 [lng, lat] pairs" });
  }
  if (!PROFILES.includes(profile)) {
    return res.status(400).json({ error: "Unknown travel profile" });
  }

  try {
    return res.status(200).json(busLine ? await getBusLine(coordinates) : await getDirections(coordinates, profile));
  } catch (error) {
    console.error("Route lookup failed:", error);
    return res.status(502).json({ error: "Could not find a route right now. Please try again." });
  }
}
