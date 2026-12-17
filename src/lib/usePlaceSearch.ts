import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { BusData, BusStop, Place } from "@/types/bus";

export interface StopMatch {
  route: BusData;
  stop: BusStop;
}

/** Stops and routes that match what the rider typed, searched locally. */
export function matchNetwork(routes: BusData[], query: string): { routes: BusData[]; stops: StopMatch[] } {
  const q = query.trim().toLowerCase();
  if (!q) return { routes: [], stops: [] };
  const routeHits = routes.filter((r) => r.Route.toLowerCase().includes(q) || r.startPoint.name.toLowerCase().includes(q) || r.endPoint.name.toLowerCase().includes(q));
  const stops: StopMatch[] = [];
  for (const route of routes) {
    for (const stop of route.busStops) {
      if (stop.name.toLowerCase().includes(q)) stops.push({ route, stop });
    }
  }
  return { routes: routeHits, stops: stops.slice(0, 6) };
}

/** Place search as the rider types, debounced. */
export function usePlaceSearch(query: string) {
  const q = query.trim();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (q.length < 3) {
      setPlaces([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      api<Place[]>(`/api/geocode?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((found) => {
          setPlaces(found);
          setLoading(false);
        })
        .catch((error: Error) => {
          if (error.name === "AbortError") return;
          setPlaces([]);
          setFailed(true);
          setLoading(false);
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  return useMemo(() => ({ places, loading, failed }), [places, loading, failed]);
}
