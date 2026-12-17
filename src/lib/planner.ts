import { farePerTicket } from "@/lib/fare";
import type { BusData, BusStop, LngLat } from "@/types/bus";

/** Rough city figures: streets add about a third to the straight-line distance. */
const WALK_DETOUR = 1.3;
const ROAD_DETOUR = 1.25;
const WALK_MPS = 1.25; // 4.5 km/h
const BUS_MPS = 5; // 18 km/h in traffic
const DWELL_S = 20; // per stop
const MAX_WALK_M = 1500;

export interface TripPlan {
  route: BusData;
  board: BusStop;
  alight: BusStop;
  /** Stops ridden. */
  stops: number;
  /** Which end of the route the bus is heading for. */
  towards: string;
  walkToM: number;
  walkFromM: number;
  minutes: { walkTo: number; ride: number; walkFrom: number; total: number };
  fare: number;
}

export function metres(a: LngLat, b: LngLat): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const mins = (seconds: number) => Math.max(1, Math.round(seconds / 60));
/** Walks under ~40 m are just stepping off the bus: count them as none. */
const walkMins = (m: number) => (m < 40 ? 0 : mins(m / WALK_MPS));

/** Minutes to walk between two points, allowing for streets. */
export function walkMinutes(a: LngLat, b: LngLat): number {
  return mins((metres(a, b) * WALK_DETOUR) / WALK_MPS);
}

/**
 * Best bus trip on each route between two places: walk to a stop, ride, walk on.
 * Buses run both ways along a route. Results are sorted quickest first.
 */
export function planTrips(routes: BusData[], from: LngLat, to: LngLat): TripPlan[] {
  const plans: TripPlan[] = [];
  for (const route of routes) {
    const stops = route.busStops;
    const near = (p: LngLat) => stops.map((s, i) => ({ i, m: metres(p, s.coords) * WALK_DETOUR })).filter((x) => x.m <= MAX_WALK_M);
    const boards = near(from);
    const alights = near(to);
    let best: TripPlan | null = null;
    for (const b of boards) {
      for (const a of alights) {
        if (a.i === b.i) continue;
        const step = a.i > b.i ? 1 : -1;
        let rideM = 0;
        for (let k = b.i; k !== a.i; k += step) rideM += metres(stops[k].coords, stops[k + step].coords) * ROAD_DETOUR;
        const count = Math.abs(a.i - b.i);
        const walkTo = walkMins(b.m);
        const ride = mins(rideM / BUS_MPS + count * DWELL_S);
        const walkFrom = walkMins(a.m);
        const total = walkTo + ride + walkFrom;
        if (!best || total < best.minutes.total) {
          best = {
            route,
            board: stops[b.i],
            alight: stops[a.i],
            stops: count,
            towards: step > 0 ? route.endPoint.name : route.startPoint.name,
            walkToM: Math.round(b.m),
            walkFromM: Math.round(a.m),
            minutes: { walkTo, ride, walkFrom, total },
            fare: farePerTicket(count),
          };
        }
      }
    }
    if (best) plans.push(best);
  }
  return plans.sort((x, y) => x.minutes.total - y.minutes.total);
}

export interface NearbyStop {
  name: string;
  coords: LngLat;
  metres: number;
  /** Every route that stops here, with that route's stop. */
  served: { route: BusData; stop: BusStop }[];
}

/** The closest stops to a point, with stops of the same name a few metres apart merged into one. */
export function nearbyStops(routes: BusData[], at: LngLat, limit = 4): NearbyStop[] {
  const found: NearbyStop[] = [];
  for (const route of routes) {
    for (const stop of route.busStops) {
      const m = metres(at, stop.coords);
      const same = found.find((f) => f.name.toLowerCase() === stop.name.toLowerCase() && metres(f.coords, stop.coords) < 150);
      if (same) {
        if (!same.served.some((s) => s.route.Route === route.Route)) same.served.push({ route, stop });
        same.metres = Math.min(same.metres, m);
      } else {
        found.push({ name: stop.name, coords: stop.coords, metres: m, served: [{ route, stop }] });
      }
    }
  }
  return found.sort((a, b) => a.metres - b.metres).slice(0, limit);
}
