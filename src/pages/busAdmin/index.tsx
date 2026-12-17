import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BusFront, Loader2, Play, RefreshCw } from "lucide-react";
import { useLiveBus } from "@/context/LiveBusContext";
import { useMapContext } from "@/context/MapContext";
import { RouteBadge } from "@/components/app/RouteBadge";

const STATUS = {
  online: { text: "Live server connected", tone: "border-ink-200 text-ink-900", dot: "bg-emerald-500" },
  connecting: { text: "Connecting to the live server…", tone: "border-ink-200 text-ink-900", dot: "bg-amber-400 animate-pulse" },
  offline: { text: "Live server is unreachable", tone: "border-red-200 text-red-700", dot: "bg-red-500" },
} as const;

export default function BusAdmin() {
  const { serverStatus, startTrip, running, logs } = useLiveBus();
  const { routes, routesLoading, routesError, reloadRoutes } = useMapContext();
  const [asked, setAsked] = useState<Record<string, boolean>>({});
  const logEnd = useRef<HTMLDivElement>(null);
  const status = STATUS[serverStatus];

  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: "nearest" });
  }, [logs]);

  const start = (routeId: string) => {
    startTrip(routeId);
    setAsked((a) => ({ ...a, [routeId]: true }));
    // Stop showing "Starting…" if the server never answers.
    setTimeout(() => setAsked((a) => ({ ...a, [routeId]: false })), 20000);
  };

  return (
    <>
      <Head>
        <title>Fleet control | MapGeox</title>
        <meta name="robots" content="noindex" />
      </Head>
      <main className="scroll-thin h-full overflow-y-auto bg-canvas">
        <div className="sticky top-0 z-10 flex h-20 items-center justify-between bg-canvas/90 px-4 backdrop-blur sm:px-10">
          <Link href="/" className="flex items-center gap-2" aria-label="MapGeox home">
            <Image src="/logo.svg" width={34} height={34} alt="" />
            <span className="font-display text-[26px] font-bold leading-none tracking-[-0.01em] text-brand-600">mapgeox</span>
          </Link>
          <Link href="/" className="rounded-full px-4 py-2.5 text-sm font-semibold text-ink-900 hover:bg-ink-100">Back to the map</Link>
        </div>
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-10 sm:py-12">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-[36px] font-display font-bold leading-tight text-ink-900">Fleet control</h1>
              <p className="mt-1 max-w-xl text-sm text-ink-600">Send a demo bus down a route. Riders watching that route see it move on the map with arrival times for every stop.</p>
            </div>
            <span className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${status.tone}`}>
              <span className={`h-2 w-2 rounded-full ${status.dot}`} /> {status.text}
            </span>
          </header>

          {serverStatus === "connecting" && (
            <p className="mt-6 rounded-lg bg-white p-4 text-sm text-ink-600">The live server sleeps when nobody is using it. Waking it can take up to a minute; the buttons below switch on as soon as it answers.</p>
          )}

          <section className="mt-6">
            {routesLoading && <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-lg bg-ink-100" />)}</div>}
            {routesError && (
              <div className="rounded-lg bg-white p-6 text-center ring-1 ring-ink-200">
                <p className="text-sm text-ink-600">Couldn&apos;t load the routes. {routesError}</p>
                <button onClick={reloadRoutes} className="btn btn-soft mt-3"><RefreshCw className="h-4 w-4" /> Try again</button>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {routes.map((route) => {
                const live = running[route.Route];
                const starting = asked[route.Route] && !live;
                return (
                  <article key={route.Route} className="rounded-xl bg-white p-6 shadow-[0_2px_10px_rgb(0_0_0/0.06)]">
                    <div className="flex items-start gap-3.5">
                      <RouteBadge id={route.Route} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[17px] font-display font-bold text-ink-900">{route.startPoint.name}</div>
                        <div className="truncate text-sm text-ink-600">to {route.endPoint.name}</div>
                        <div className="mt-0.5 text-xs text-ink-500">{route.busStops.length} stops</div>
                      </div>
                      {live && <span className="flex items-center gap-1.5 rounded-full border border-ink-200 px-2.5 py-1 text-xs font-semibold text-ink-900"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Running</span>}
                    </div>
                    <button onClick={() => start(route.Route)} disabled={serverStatus !== "online" || live || starting} className="btn btn-dark mt-5 w-full">
                      {starting ? <><Loader2 className="h-4.5 w-4.5 animate-spin" /> Starting…</> : live ? <><BusFront className="h-4.5 w-4.5" /> Bus is on the road</> : <><Play className="h-4.5 w-4.5" /> Start bus</>}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="mt-12">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[22px] font-display font-bold text-ink-900">Activity</h2>
              <span className="text-sm text-ink-500">{logs.length} entries</span>
            </div>
            <div className="scroll-thin mt-4 h-64 overflow-y-auto rounded-xl bg-white p-5 font-mono text-[13px] leading-6 text-ink-700" translate="no">
              {logs.length === 0 ? <div className="text-ink-400">Nothing yet.</div> : logs.map((line, i) => <div key={i}>{line}</div>)}
              <div ref={logEnd} />
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
