import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellRing, BusFront, ChevronDown, ChevronLeft, CloudRain, CloudSun, Crosshair, Heart, Loader2, Map as MapIcon, Navigation, Play, Share, Star, Ticket, X } from "lucide-react";
import { useMapContext } from "@/context/MapContext";
import { StopEta, useLiveBus } from "@/context/LiveBusContext";
import { useUI } from "@/context/UIContext";
import { Panel, Snap } from "@/components/ui/Panel";
import { FARE, farePerTicket } from "@/lib/fare";
import { formatDistance, formatDuration } from "@/lib/format";
import { routeColor } from "@/lib/routeColor";
import { useSaved } from "@/lib/useSaved";
import { useWeather } from "@/lib/useWeather";
import { Reviews } from "./Reviews";
import { RouteBadge } from "./RouteBadge";

/** Alert the rider when the bus is this close to their stop. */
const ALERT_SECONDS = 120;

function etaText(eta: StopEta | undefined): { main: string; sub: string } | null {
  if (!eta) return null;
  if (eta.reached) return { main: "Passed", sub: eta.eta ?? "" };
  if (eta.etaSeconds == null) return eta.eta ? { main: eta.eta, sub: "" } : null;
  const mins = Math.round(eta.etaSeconds / 60);
  return { main: mins < 1 ? "Now" : `${mins} min`, sub: eta.eta ?? "" };
}

export function RoutePanel() {
  const { selectedRoute, routeLine, clearRoute, focusedStopId, focusStop, followBus, setFollowBus, openDirections, ticketPreview, setTicketPreview } = useMapContext();
  const { serverStatus, tripStatus, bus, etas, startTrip } = useLiveBus();
  const { openTickets, setDraft, toast } = useUI();
  const { isSaved, toggle } = useSaved();
  const [snap, setSnap] = useState<Snap>("half");
  const [rating, setRating] = useState<{ avg: number; count: number } | null>(null);
  const [showReviews, setShowReviews] = useState(false);
  const [alerts, setAlerts] = useState<Record<string, true>>({});
  const focusedRow = useRef<HTMLLIElement>(null);
  const weather = useWeather(selectedRoute?.startPoint.coords ?? null);

  const routeId = selectedRoute?.Route;
  useEffect(() => {
    setRating(null);
    setAlerts({});
    setShowReviews(false);
  }, [routeId]);

  useEffect(() => {
    if (focusedStopId) focusedRow.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focusedStopId]);

  // Fire stop alerts once the bus is close.
  useEffect(() => {
    if (!selectedRoute) return;
    const due = Object.keys(alerts).filter((id) => {
      const eta = etas[id];
      return eta && (eta.reached || (eta.etaSeconds != null && eta.etaSeconds <= ALERT_SECONDS));
    });
    if (due.length === 0) return;
    for (const id of due) {
      const stop = selectedRoute.busStops.find((s) => s.stopId === id);
      const text = etas[id]?.reached ? `Bus ${selectedRoute.Route} is at ${stop?.name}` : `Bus ${selectedRoute.Route} is about 2 min from ${stop?.name}`;
      toast(text, "success");
      navigator.vibrate?.([200, 100, 200]);
      if ("Notification" in window && Notification.permission === "granted") new Notification("MapGeox", { body: text, icon: "/logo.svg" });
    }
    setAlerts((a) => Object.fromEntries(Object.entries(a).filter(([id]) => !due.includes(id))) as Record<string, true>);
  }, [etas, alerts, selectedRoute, toast]);

  const onSummary = useCallback((avg: number, count: number) => setRating({ avg, count }), []);

  if (!selectedRoute) return null;
  const stops = selectedRoute.busStops;
  const color = routeColor(selectedRoute.Route).solid;
  const nextIndex = stops.findIndex((s) => etas[s.stopId] && !etas[s.stopId].reached);
  const nextStop = nextIndex >= 0 ? stops[nextIndex] : null;
  const nextEta = nextStop ? etaText(etas[nextStop.stopId]) : null;
  const passed = stops.filter((s) => etas[s.stopId]?.reached).length;
  const liveNow = tripStatus === "running" && !!bus;
  const preview = ticketPreview && ticketPreview.routeId === selectedRoute.Route ? ticketPreview : null;
  const previewFrom = preview && stops.find((s) => s.stopId === preview.fromStopId);
  const previewTo = preview && stops.find((s) => s.stopId === preview.toStopId);
  const saved = isSaved(selectedRoute.Route);

  const share = async () => {
    const url = `${window.location.origin}/?route=${encodeURIComponent(selectedRoute.Route)}`;
    try {
      if (navigator.share && window.innerWidth < 768) await navigator.share({ title: "MapGeox", text: `Route ${selectedRoute.Route} live`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied. Anyone who opens it sees this route live.", "success");
      }
    } catch {
      /* share sheet closed */
    }
  };

  const toggleAlert = async (stopId: string, name: string) => {
    if (alerts[stopId]) {
      setAlerts((a) => Object.fromEntries(Object.entries(a).filter(([id]) => id !== stopId)) as Record<string, true>);
      toast(`Alert for ${name} turned off`);
      return;
    }
    if ("Notification" in window && Notification.permission === "default") await Notification.requestPermission().catch(() => undefined);
    setAlerts((a) => ({ ...a, [stopId]: true }));
    toast(`We'll alert you when the bus is 2 min from ${name}`, "success");
  };

  const bookFrom = (stopId: string) => {
    openTickets("book", selectedRoute.Route);
    setDraft({ routeId: selectedRoute.Route, fromStopId: stopId, toStopId: "" });
  };

  // Live status strip under the title.
  let status: React.ReactNode;
  if (serverStatus !== "online") {
    status = (
      <div className="flex items-center gap-3 rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-600">
        {serverStatus === "connecting" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <span className="h-2 w-2 shrink-0 rounded-full bg-ink-300" />}
        {serverStatus === "connecting" ? "Connecting to live tracking… the first time can take up to a minute." : "Live tracking is offline. Stops and tickets still work."}
      </div>
    );
  } else if (liveNow) {
    status = (
      <div className="rounded-lg bg-brand-50 px-4 py-3.5 text-ink-900 ring-1 ring-brand-100">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-emerald-700">
              <span className="relative flex h-2 w-2"><span className="ping-soft absolute inset-0 rounded-full bg-emerald-500" /><span className="relative h-2 w-2 rounded-full bg-emerald-500" /></span>
              Live · {Math.round(bus!.speedKmh)} km/h
            </div>
            <div className="mt-1 text-xs text-ink-500">{nextStop ? "Next stop" : "Arriving at"}</div>
            <div className="truncate text-lg font-bold leading-tight">{nextStop ? nextStop.name : stops[stops.length - 1].name}</div>
          </div>
          {nextEta && (
            <div className="shrink-0 text-right">
              <div className="text-[28px] font-display font-bold leading-none tabular-nums text-brand-700">{nextEta.main === "Now" ? "Now" : nextEta.main.replace(" min", "")}</div>
              {nextEta.main !== "Now" && <div className="text-xs font-semibold text-brand-700/70">min</div>}
            </div>
          )}
        </div>
        <div className="mt-3 flex items-center gap-3 text-xs font-semibold text-ink-500">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-100" role="progressbar" aria-label="Trip progress" aria-valuemin={0} aria-valuemax={stops.length} aria-valuenow={passed}>
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(passed / stops.length) * 100}%`, background: color }} />
          </div>
          {passed}/{stops.length}
          <button onClick={() => setFollowBus(!followBus)} aria-pressed={followBus} className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${followBus ? "bg-brand-600 text-white" : "bg-white text-brand-700 ring-1 ring-brand-200 hover:ring-brand-400"}`}>
            <Crosshair className="h-3.5 w-3.5" /> {followBus ? "Following" : "Follow"}
          </button>
        </div>
      </div>
    );
  } else if (tripStatus === "waiting" || tripStatus === "starting") {
    status = (
      <div className="flex items-center gap-3 rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-600">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> {tripStatus === "starting" ? "Starting the bus…" : "Checking for a bus on this route…"}
      </div>
    );
  } else {
    status = (
      <div className="flex items-center gap-3 rounded-xl bg-ink-50 px-4 py-3">
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold text-ink-900">{tripStatus === "finished" ? "The bus reached the last stop" : "No bus running right now"}</div>
          <div className="text-ink-500">Demo network: send one out to see live times.</div>
        </div>
        <button onClick={() => startTrip()} className="btn btn-dark h-9 shrink-0 px-3 text-sm"><Play className="h-4 w-4" /> {tripStatus === "finished" ? "Run again" : "Start bus"}</button>
      </div>
    );
  }

  return (
    <Panel
      snap={snap}
      onSnapChange={setSnap}
      peek={190}
      header={
        <div className="px-4 pb-3 md:px-6 md:pt-5">
          <div className="flex items-center gap-2">
            <button onClick={clearRoute} aria-label="Back to all routes" className="icon-btn -ml-1 h-9 w-9 text-ink-900"><ChevronLeft className="h-5 w-5" /></button>
            <RouteBadge id={selectedRoute.Route} size="sm" />
            <div className="min-w-0 flex-1 pl-1">
              <h1 className="truncate text-lg font-display font-bold leading-tight text-ink-900">{selectedRoute.startPoint.name} → {selectedRoute.endPoint.name}</h1>
              <p className="truncate text-sm text-ink-500">
                {stops.length} stops{routeLine && <> · {formatDistance(routeLine.distance)} · ~{formatDuration(routeLine.duration)}</>}
                {weather && <> · {weather.slow ? <CloudRain className="inline h-3.5 w-3.5" /> : <CloudSun className="inline h-3.5 w-3.5" />} {weather.temperature}°</>}
              </p>
            </div>
            <button onClick={share} aria-label="Share route" className="icon-btn h-9 w-9 text-ink-900"><Share className="h-4.5 w-4.5" /></button>
            <button
              onClick={() => toast(toggle(selectedRoute.Route) ? `Saved route ${selectedRoute.Route}` : `Removed route ${selectedRoute.Route} from saved`)}
              aria-label={saved ? "Remove from saved" : "Save route"}
              aria-pressed={saved}
              className="icon-btn -mr-1 h-9 w-9 text-ink-900"
            >
              <Heart className={`h-4.5 w-4.5 ${saved ? "fill-brand-600 text-brand-600" : ""}`} />
            </button>
          </div>
          <div className="mt-3">{status}</div>
          {weather?.slow && <p className="mt-2 text-xs text-ink-500">{weather.label} on the route: allow a few extra minutes.</p>}
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 text-sm text-ink-500">
            <div className="text-base text-ink-900"><span className="text-lg font-display font-bold">₹{FARE.base}–₹{farePerTicket(stops.length - 1)}</span></div>
            per ticket · valid 24 h
          </div>
          <button onClick={() => openTickets("book", selectedRoute.Route)} className="btn btn-primary shrink-0">
            <Ticket className="h-4.5 w-4.5" /> Book a ticket
          </button>
        </div>
      }
    >
      <div className="px-4 pb-6 md:px-6">
        {preview && previewFrom && previewTo && (
          <div className="mb-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <MapIcon className="h-5 w-5 shrink-0 text-emerald-700" />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-semibold text-emerald-900">Your trip is shown in green</div>
              <div className="truncate text-emerald-800">{previewFrom.name} → {previewTo.name}</div>
            </div>
            <button onClick={() => openTickets("book", selectedRoute.Route)} className="btn h-9 shrink-0 bg-emerald-700 px-3 text-sm text-white hover:bg-emerald-800">Book</button>
            <button onClick={() => setTicketPreview(null)} aria-label="Clear ticket preview" className="icon-btn h-8 w-8 text-emerald-800 hover:bg-emerald-100"><X className="h-4 w-4" /></button>
          </div>
        )}

        <ol style={{ "--route": color } as React.CSSProperties} aria-label="Stops">
          {stops.map((stop, index) => {
            const eta = etas[stop.stopId];
            const text = etaText(eta);
            const first = index === 0;
            const last = index === stops.length - 1;
            const focused = stop.stopId === focusedStopId;
            const isNext = liveNow && index === nextIndex;
            const alertOn = !!alerts[stop.stopId];
            const reached = !!eta?.reached;
            return (
              <li key={stop.stopId} ref={focused ? focusedRow : undefined}>
                {/* The bus itself, drawn between the stop it left and the one it is heading to. */}
                {isNext && (
                  <div className="flex items-center gap-3 px-2">
                    <span className="relative flex w-6 shrink-0 justify-center self-stretch" aria-hidden>
                      <span className="absolute inset-y-0 w-1 bg-(--route)" />
                      <span className="relative my-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-(--route) text-white ring-4 ring-white"><BusFront className="h-3.5 w-3.5" /></span>
                    </span>
                    <span className="text-xs font-semibold text-(--route)">Bus is here</span>
                  </div>
                )}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => { focusStop(focused ? null : stop); if (!focused) setSnap("half"); }}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); focusStop(focused ? null : stop); } }}
                  className={`flex w-full items-stretch gap-3 rounded-lg px-2 text-left transition-colors ${focused ? "bg-ink-100" : "hover:bg-ink-50"}`}
                >
                  <span className="relative flex w-6 shrink-0 justify-center" aria-hidden>
                    <span className={`absolute w-1 ${first ? "top-1/2 bottom-0" : last ? "top-0 bottom-1/2" : "inset-y-0"} ${reached ? "bg-ink-200" : "bg-(--route)"}`} />
                    <span className={`relative my-auto rounded-full border-[3px] bg-white ${first || last ? "h-4 w-4" : "h-3 w-3"} ${reached ? "border-ink-300" : "border-(--route)"}`} />
                  </span>
                  <span className="min-w-0 flex-1 py-3">
                    <span className={`flex items-center gap-1.5 text-[15px] ${reached ? "text-ink-400" : isNext ? "font-bold text-ink-900" : "font-medium text-ink-900"}`}>
                      <span className="truncate">{stop.name}</span>
                      {alertOn && <BellRing className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-label="Alert on" />}
                    </span>
                    {(first || last) && <span className="block text-xs text-ink-500">{first ? "First stop" : "Last stop"}</span>}
                  </span>
                  <span className="flex shrink-0 flex-col items-end justify-center py-2 text-right">
                    {text ? (
                      <>
                        <span className={`text-[15px] font-display font-bold ${reached ? "text-ink-400 font-semibold" : text.main === "Now" ? "text-emerald-600" : "text-ink-900"}`}>{text.main}</span>
                        {text.sub && <span className="text-xs text-ink-400">{text.sub}</span>}
                      </>
                    ) : (
                      <span className="text-sm text-ink-300">—</span>
                    )}
                  </span>
                </div>
                {focused && (
                  <div className="mb-2 ml-11 flex flex-wrap gap-2 pb-1 pt-1">
                    {!reached && (
                      <button onClick={() => void toggleAlert(stop.stopId, stop.name)} aria-pressed={alertOn} className={`btn h-9 px-3 text-sm ${alertOn ? "btn-dark" : "btn-ghost"}`}>
                        {alertOn ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />} {alertOn ? "Alert on" : "Alert me"}
                      </button>
                    )}
                    <button onClick={() => openDirections({ to: { label: stop.name, coords: stop.coords } })} className="btn btn-ghost h-9 px-3 text-sm"><Navigation className="h-4 w-4" /> Directions here</button>
                    <button onClick={() => bookFrom(stop.stopId)} className="btn btn-ghost h-9 px-3 text-sm"><Ticket className="h-4 w-4" /> Board here</button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-6 border-t border-ink-200 pt-4">
          <button onClick={() => setShowReviews(!showReviews)} aria-expanded={showReviews} className="flex w-full items-center justify-between py-1 text-left">
            <span className="flex items-center gap-2 text-[15px] font-semibold text-ink-900">
              <Star className="h-4 w-4 fill-ink-900" />
              {rating && rating.count > 0 ? `${rating.avg.toFixed(1)} · ${rating.count} rider review${rating.count > 1 ? "s" : ""}` : "Rider reviews"}
            </span>
            <ChevronDown className={`h-5 w-5 text-ink-500 transition-transform ${showReviews ? "rotate-180" : ""}`} />
          </button>
          {/* Stays mounted so the rating above is known before the section is opened. */}
          <div className={showReviews ? "mt-4" : "hidden"}>
            <Reviews routeId={selectedRoute.Route} onSummary={onSummary} />
          </div>
        </div>
      </div>
    </Panel>
  );
}
