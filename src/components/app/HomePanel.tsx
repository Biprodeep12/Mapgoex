import Link from "next/link";
import { BusFront, ChevronRight, Heart, Loader2, LocateFixed, RefreshCw, Search } from "lucide-react";
import { useMapContext } from "@/context/MapContext";
import { useLiveBus } from "@/context/LiveBusContext";
import { useUI } from "@/context/UIContext";
import { Panel } from "@/components/ui/Panel";
import { formatDistance } from "@/lib/format";
import { nearbyStops } from "@/lib/planner";
import { useSaved } from "@/lib/useSaved";
import type { BusData } from "@/types/bus";
import { RouteBadge } from "./RouteBadge";

const SERVER_LABEL = {
  online: { text: "Live tracking on", dot: "bg-emerald-500" },
  connecting: { text: "Connecting to live tracking…", dot: "bg-amber-400 animate-pulse" },
  offline: { text: "Live tracking offline", dot: "bg-ink-300" },
} as const;

function today() {
  return new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
}

export function HomePanel() {
  const { routes, routesLoading, routesError, reloadRoutes, selectRoute, routeLoading, focusStop, openDirections, userLocation, locate, locating } = useMapContext();
  const { serverStatus, running } = useLiveBus();
  const { toast } = useUI();
  const { isSaved, toggle } = useSaved();
  const server = SERVER_LABEL[serverStatus];

  const nearby = userLocation ? nearbyStops(routes, userLocation, 4) : [];
  const saved = routes.filter((r) => isSaved(r.Route));
  const others = routes.filter((r) => !isSaved(r.Route));

  const planTrip = () => openDirections(userLocation ? { from: { label: "Your location", coords: userLocation } } : undefined);

  const routeRow = (route: BusData) => {
    const live = running[route.Route];
    const on = isSaved(route.Route);
    return (
      <li key={route.Route} className="flex items-center">
        <button
          onClick={() => void selectRoute(route)}
          disabled={!!routeLoading}
          aria-label={`Open route ${route.Route}: ${route.startPoint.name} to ${route.endPoint.name}`}
          className="flex min-w-0 flex-1 items-center gap-4 py-3.5 text-left disabled:opacity-70"
        >
          <RouteBadge id={route.Route} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-bold text-ink-900">{route.startPoint.name} → {route.endPoint.name}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-500">
              {live ? <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Bus live</span> : "No bus running"}
              <span aria-hidden>·</span> {route.busStops.length} stops
            </span>
          </span>
          {routeLoading === route.Route ? <Loader2 className="h-5 w-5 animate-spin text-ink-500" /> : <ChevronRight className="h-5 w-5 text-ink-300" />}
        </button>
        <button
          onClick={() => toast(toggle(route.Route) ? `Saved route ${route.Route}` : `Removed route ${route.Route} from saved`)}
          aria-label={on ? `Remove route ${route.Route} from saved` : `Save route ${route.Route}`}
          aria-pressed={on}
          className="icon-btn ml-1 h-9 w-9"
        >
          <Heart className={`h-4.5 w-4.5 ${on ? "fill-brand-600 text-brand-600" : "text-ink-400"}`} />
        </button>
      </li>
    );
  };

  return (
    <Panel
      peek={150}
      header={
        <div className="px-6 pb-3 pt-1 md:pt-7">
          <div className="hidden md:block">
            <h1 className="text-[28px] font-display font-bold leading-tight text-ink-900">Kolkata buses</h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-500">{today()} <span aria-hidden>·</span> <span className={`h-2 w-2 rounded-full ${server.dot}`} /> {server.text}</p>
          </div>
          <button onClick={planTrip} className="mt-2 flex h-16 w-full items-center gap-3 rounded-lg bg-brand-600 pl-3 pr-4 text-left text-white transition-colors hover:bg-brand-700 md:mt-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20"><Search className="h-5 w-5" strokeWidth={2.75} /></span>
            <span className="flex-1 text-lg font-bold">Where to?</span>
            <span className="text-sm font-medium text-white/80">Plan a trip</span>
          </button>
        </div>
      }
    >
      <div className="px-6 pb-8">
        <section className="pt-3">
          <h2 className="text-lg font-display font-bold text-ink-900">Stops near you</h2>
          {!userLocation ? (
            <button onClick={() => void locate()} disabled={locating} className="mt-3 flex w-full items-center gap-4 rounded-lg border-2 border-dashed border-ink-200 p-4 text-left hover:border-ink-300 hover:bg-ink-50">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-ink-900">Use my location</span>
                <span className="block text-sm text-ink-500">See the closest stops and which buses stop there</span>
              </span>
            </button>
          ) : nearby.length === 0 ? (
            <p className="mt-2 text-sm text-ink-500">No stops found yet.</p>
          ) : (
            <ul className="mt-1 divide-y divide-ink-200">
              {nearby.map((stop) => (
                <li key={`${stop.name}-${stop.coords.join(",")}`}>
                  <button
                    onClick={async () => { const first = stop.served[0]; await selectRoute(first.route); focusStop(first.stop); }}
                    className="flex w-full items-center gap-4 py-3.5 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[2.5px] border-brand-600 bg-white text-brand-600"><BusFront className="h-4 w-4" strokeWidth={2.25} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold text-ink-900">{stop.name}</span>
                      <span className="block text-sm text-ink-500">{formatDistance(stop.metres)} · {Math.max(1, Math.round((stop.metres * 1.3) / 75))} min walk</span>
                    </span>
                    <span className="flex shrink-0 flex-wrap justify-end gap-1">
                      {stop.served.map(({ route }) => (
                        <span key={route.Route} className="relative">
                          <RouteBadge id={route.Route} size="xs" />
                          {running[route.Route] && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" aria-label="bus live" />}
                        </span>
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {routesLoading && (
          <div className="mt-6 space-y-3" aria-label="Loading routes">
            {[0, 1].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-ink-100" />)}
          </div>
        )}

        {routesError && (
          <div className="mt-6 rounded-xl border border-ink-200 p-5 text-center">
            <p className="text-sm text-ink-600">Couldn&apos;t load the bus routes. {routesError}</p>
            <button onClick={reloadRoutes} className="btn btn-ghost mt-3 h-10 text-sm"><RefreshCw className="h-4 w-4" /> Try again</button>
          </div>
        )}

        {saved.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-display font-bold text-ink-900">Saved routes</h2>
            <ul className="divide-y divide-ink-200">{saved.map(routeRow)}</ul>
          </section>
        )}

        {others.length > 0 && (
          <section className="mt-6">
            <h2 className="text-lg font-display font-bold text-ink-900">{saved.length ? "Other routes" : "All routes"}</h2>
            <ul className="divide-y divide-ink-200">{others.map(routeRow)}</ul>
          </section>
        )}

        <footer className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-ink-200 pt-5 text-sm text-ink-500">
          <span>© {new Date().getFullYear()} MapGeox</span>
          <span aria-hidden>·</span>
          <Link href="/Info" className="hover:underline">About</Link>
          <span aria-hidden>·</span>
          <Link href="/busAdmin" className="hover:underline">Fleet control</Link>
        </footer>
      </div>
    </Panel>
  );
}
