import { useMemo } from "react";
import { routeColor } from "@/lib/routeColor";
import type { BusData } from "@/types/bus";

const W = 320;
const H = 160;
const PAD = 26;

/** A small drawing of the route's shape, used as the picture on route cards. */
export function RouteCover({ route, className = "" }: { route: BusData; className?: string }) {
  const color = routeColor(route.Route).solid;
  const points = useMemo(() => {
    const coords = route.busStops.map((s) => s.coords);
    if (coords.length < 2) return [];
    const lats = coords.map((c) => c[1]);
    const lngs = coords.map((c) => c[0]);
    const k = Math.cos((((Math.min(...lats) + Math.max(...lats)) / 2) * Math.PI) / 180);
    const minX = Math.min(...lngs) * k;
    const maxX = Math.max(...lngs) * k;
    const minY = Math.min(...lats);
    const maxY = Math.max(...lats);
    const scale = Math.min((W - PAD * 2) / Math.max(maxX - minX, 1e-6), (H - PAD * 2) / Math.max(maxY - minY, 1e-6));
    const offX = (W - (maxX - minX) * scale) / 2;
    const offY = (H - (maxY - minY) * scale) / 2;
    return coords.map(([lng, lat]) => [offX + (lng * k - minX) * scale, H - (offY + (lat - minY) * scale)] as const);
  }, [route]);

  const path = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  const patternId = `dots-${route.Route}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`block h-full w-full bg-ink-100 ${className}`} role="img" aria-label={`Map of route ${route.Route}`}>
      <defs>
        <pattern id={patternId} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.1" fill="#d9d9d9" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${patternId})`} />
      {path && (
        <>
          <path d={path} fill="none" stroke="white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
          <path d={path} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {points.slice(1, -1).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" fill="white" stroke={color} strokeWidth="1.6" />)}
          {first && <circle cx={first[0]} cy={first[1]} r="6" fill="white" stroke={color} strokeWidth="3" />}
          {last && <circle cx={last[0]} cy={last[1]} r="6" fill={color} stroke="white" strokeWidth="2.5" />}
        </>
      )}
    </svg>
  );
}
