// Server-only. Turn-by-turn directions with two providers:
// openrouteservice (needs ORS_API_KEY) first, the public OSRM servers as the fallback.
import type { LineString } from "geojson";
import { lineString, point, pointToLineDistance } from "@turf/turf";
import type { Directions, DirectionStep, LngLat, TravelProfile } from "@/types/bus";

const ORS_BASE = process.env.ORS_BASE_URL || "https://api.heigit.org/openrouteservice";
const OSRM: Record<TravelProfile, string> = {
  "driving-car": "https://router.project-osrm.org/route/v1/driving",
  "foot-walking": "https://routing.openstreetmap.de/routed-foot/route/v1/foot",
};
const TIMEOUT_MS = 12000;

// Bus routes are asked for again and again, so keep recent answers in memory.
const cache = new Map<string, { at: number; value: Directions }>();
const CACHE_TTL = 6 * 60 * 60 * 1000;
const CACHE_MAX = 200;

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json();
}

type OrsStep = { instruction?: string; distance?: number; duration?: number };
type OrsResponse = {
  features?: Array<{
    geometry: LineString;
    properties?: {
      summary?: { distance?: number; duration?: number };
      segments?: Array<{ steps?: OrsStep[] }>;
    };
  }>;
};

async function fromOrs(coords: LngLat[], profile: TravelProfile): Promise<Directions> {
  const key = process.env.ORS_API_KEY;
  if (!key) throw new Error("ORS_API_KEY is not set");
  const data = (await fetchJson(`${ORS_BASE}/v2/directions/${profile}/geojson`, {
    method: "POST",
    headers: { Authorization: key, "Content-Type": "application/json" },
    body: JSON.stringify({ coordinates: coords }),
  })) as OrsResponse;
  const feature = data.features?.[0];
  if (!feature?.geometry?.coordinates?.length) throw new Error("openrouteservice returned no route");
  const steps: DirectionStep[] = (feature.properties?.segments ?? [])
    .flatMap((s) => s.steps ?? [])
    .filter((s) => s.instruction)
    .map((s) => ({ instruction: s.instruction as string, distance: s.distance ?? 0, duration: s.duration ?? 0 }));
  return {
    geometry: feature.geometry,
    distance: feature.properties?.summary?.distance ?? 0,
    duration: feature.properties?.summary?.duration ?? 0,
    steps,
    profile,
  };
}

type OsrmStep = { name?: string; distance?: number; duration?: number; maneuver?: { type?: string; modifier?: string } };
type OsrmResponse = {
  routes?: Array<{ geometry: LineString; distance: number; duration: number; legs?: Array<{ steps?: OsrmStep[] }> }>;
};

function osrmInstruction(step: OsrmStep): string | null {
  const type = step.maneuver?.type ?? "";
  const modifier = step.maneuver?.modifier ?? "";
  const road = step.name ? ` onto ${step.name}` : "";
  const on = step.name ? ` on ${step.name}` : "";
  switch (type) {
    case "depart":
      return `Head out${on}`;
    case "arrive":
      return "Arrive at your destination";
    case "roundabout":
    case "rotary":
      return `Take the roundabout${road}`;
    case "merge":
      return `Merge${road}`;
    case "fork":
      return `Keep ${modifier.includes("left") ? "left" : "right"}${road}`;
    case "on ramp":
    case "off ramp":
      return `Take the ramp${road}`;
    case "end of road":
      return `At the end of the road turn ${modifier || "ahead"}${road}`;
    case "new name":
    case "continue":
      return modifier && modifier !== "straight" ? `Turn ${modifier}${road}` : `Continue${on}`;
    case "turn":
      return modifier === "straight" ? `Continue straight${on}` : modifier === "uturn" ? "Make a U-turn" : `Turn ${modifier}${road}`;
    default:
      return step.name ? `Continue${on}` : null;
  }
}

async function fromOsrm(coords: LngLat[], profile: TravelProfile): Promise<Directions> {
  const path = coords.map((c) => `${c[0]},${c[1]}`).join(";");
  const data = (await fetchJson(`${OSRM[profile]}/${path}?overview=full&geometries=geojson&steps=true`)) as OsrmResponse;
  const route = data.routes?.[0];
  if (!route?.geometry?.coordinates?.length) throw new Error("OSRM returned no route");
  const steps: DirectionStep[] = [];
  for (const step of (route.legs ?? []).flatMap((l) => l.steps ?? [])) {
    const instruction = osrmInstruction(step);
    // Intermediate "arrive" steps belong to waypoints (bus stops), not to the traveller.
    if (!instruction || (step.maneuver?.type === "arrive" && step !== route.legs?.at(-1)?.steps?.at(-1))) continue;
    steps.push({ instruction, distance: step.distance ?? 0, duration: step.duration ?? 0 });
  }
  return { geometry: route.geometry, distance: route.distance, duration: route.duration, steps, profile };
}

export async function getDirections(coords: LngLat[], profile: TravelProfile): Promise<Directions> {
  const cacheKey = `${profile}|${coords.map((c) => `${c[0].toFixed(5)},${c[1].toFixed(5)}`).join(";")}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value;

  let value: Directions;
  try {
    value = await fromOrs(coords, profile);
  } catch (orsError) {
    try {
      value = await fromOsrm(coords, profile);
    } catch (osrmError) {
      throw new Error(`No routing provider answered (${(orsError as Error).message}; ${(osrmError as Error).message})`);
    }
  }

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(cacheKey, { at: Date.now(), value });
  return value;
}

/** A stop further than this from the line becomes a point the line must pass. */
const STOP_REACH_METRES = 120;

/**
 * The road a bus drives along its stops. Routing through every stop makes the line
 * double back wherever a stop sits on a side street or across a divided road, so
 * start with the direct road between the two ends and only pull the line through
 * stops it would otherwise miss. The live bus server follows the same rule.
 */
export async function getBusLine(stops: LngLat[]): Promise<Directions> {
  let via = [0, stops.length - 1];
  let result = await getDirections(via.map((i) => stops[i]), "driving-car");
  for (let round = 0; round < 3; round++) {
    const line = lineString(result.geometry.coordinates);
    const missed = stops
      .map((_, i) => i)
      .filter((i) => !via.includes(i) && pointToLineDistance(point(stops[i]), line, { units: "meters" }) > STOP_REACH_METRES);
    if (missed.length === 0) break;
    via = [...via, ...missed].sort((a, b) => a - b);
    result = await getDirections(via.map((i) => stops[i]), "driving-car");
  }
  return result;
}
