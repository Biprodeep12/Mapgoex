import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { BusData, Review } from "@/types/bus";

export interface RatingSummary {
  avg: number;
  count: number;
}

/** Average star rating of every route, for the route cards. */
export function useRouteRatings(routes: BusData[]) {
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  const ids = routes.map((r) => r.Route).join(",");

  useEffect(() => {
    if (!ids) return;
    let cancelled = false;
    Promise.all(
      ids.split(",").map((id) =>
        api<Review[]>(`/api/reviews/${encodeURIComponent(id)}`)
          .then((list) => [id, { count: list.length, avg: list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0 }] as const)
          .catch(() => [id, { count: 0, avg: 0 }] as const),
      ),
    ).then((pairs) => !cancelled && setRatings(Object.fromEntries(pairs)));
    return () => {
      cancelled = true;
    };
  }, [ids]);

  return ratings;
}
