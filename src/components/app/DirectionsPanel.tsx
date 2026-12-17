import { useEffect, useRef, useState } from "react";
import { ArrowUpDown, BusFront, CarFront, ChevronLeft, CircleDot, Footprints, Loader2, LocateFixed, MapPin, X } from "lucide-react";
import { useMapContext } from "@/context/MapContext";
import { Panel, Snap } from "@/components/ui/Panel";
import { formatDistance, formatDuration } from "@/lib/format";
import { matchNetwork, usePlaceSearch } from "@/lib/usePlaceSearch";
import type { Place, TravelMode } from "@/types/bus";
import { TripPlans } from "./TripPlans";

const MODES: { id: TravelMode; label: string; icon: typeof Footprints }[] = [
  { id: "transit", label: "Bus", icon: BusFront },
  { id: "foot-walking", label: "Walk", icon: Footprints },
  { id: "driving-car", label: "Drive", icon: CarFront },
];

type End = "from" | "to";

export function DirectionsPanel() {
  const {
    routes, dirFrom, dirTo, dirProfile, dirResult, dirLoading, dirError,
    setDirFrom, setDirTo, setDirProfile, swapDirections, closeDirections,
    locate, locating, flyTo, selectedRoute,
  } = useMapContext();

  const [editing, setEditing] = useState<End | null>(dirFrom ? (dirTo ? null : "to") : "from");
  const [text, setText] = useState("");
  const [snap, setSnap] = useState<Snap>("half");
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  const { places, loading, failed } = usePlaceSearch(editing ? text : "");
  const network = matchNetwork(routes, editing ? text : "");

  // Put the cursor in whichever end still needs filling.
  useEffect(() => {
    if (editing === "from") fromRef.current?.focus({ preventScroll: true });
    if (editing === "to") toRef.current?.focus({ preventScroll: true });
  }, [editing]);

  const choose = (place: Place) => {
    const end = editing;
    if (!end) return;
    (end === "from" ? setDirFrom : setDirTo)(place);
    setText("");
    const otherMissing = end === "from" ? !dirTo : !dirFrom;
    setEditing(otherMissing ? (end === "from" ? "to" : "from") : null);
    if (otherMissing) flyTo(place.coords, 15);
    else setSnap("half");
  };

  const useMyLocation = async () => {
    const coords = await locate();
    if (coords) choose({ label: "Your location", coords });
  };

  const startEdit = (end: End) => {
    setEditing(end);
    setText("");
    setSnap("full");
  };

  const input = (end: End, place: Place | null, ref: React.RefObject<HTMLInputElement | null>) => (
    <div className={`relative px-4 py-2.5 ${editing === end ? "bg-ink-50" : ""}`}>
      <span className="block text-xs font-semibold text-ink-500">{end === "from" ? "From" : "To"}</span>
      <input
        ref={ref}
        type="text"
        autoComplete="off"
        value={editing === end ? text : place?.label ?? ""}
        onFocus={() => editing !== end && startEdit(end)}
        onChange={(e) => setText(e.target.value)}
        placeholder={end === "from" ? "Starting point" : "Where are you going?"}
        aria-label={end === "from" ? "Starting point" : "Destination"}
        className="focus-bare w-full bg-transparent pr-8 text-sm text-ink-900 outline-none placeholder:text-ink-500"
      />
      {(place || (editing === end && text)) && (
        <button
          onClick={() => { (end === "from" ? setDirFrom : setDirTo)(null); startEdit(end); }}
          aria-label={`Clear ${end === "from" ? "starting point" : "destination"}`}
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-400 hover:bg-ink-100 hover:text-ink-700"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const suggestion = "flex w-full items-center gap-4 rounded-xl px-3 py-2.5 text-left hover:bg-ink-50";
  const tile = "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-900";

  return (
    <Panel
      snap={snap}
      onSnapChange={setSnap}
      peek={196}
      header={
        <div className="px-6 pb-4 pt-1 md:pt-5">
          <div className="-ml-2 mb-3 flex items-center gap-2">
            <button onClick={closeDirections} aria-label="Close directions" className="icon-btn h-9 w-9 text-ink-900"><ChevronLeft className="h-5 w-5" /></button>
            <h2 className="text-[26px] font-display font-bold text-ink-900">Plan a trip</h2>
          </div>
          <div className="relative overflow-hidden rounded-lg border-2 border-ink-200 focus-within:border-brand-600">
            {input("from", dirFrom, fromRef)}
            <div className="h-0.5 bg-ink-200" />
            {input("to", dirTo, toRef)}
            <button onClick={swapDirections} disabled={!dirFrom && !dirTo} aria-label="Swap start and destination" className="absolute right-10 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink-200 bg-white text-ink-900 shadow-sm hover:border-ink-900 disabled:opacity-40"><ArrowUpDown className="h-4 w-4" strokeWidth={2.5} /></button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-ink-100 p-1" role="radiogroup" aria-label="Travel mode">
            {MODES.map(({ id, label, icon: Icon }) => (
              <button key={id} role="radio" aria-checked={dirProfile === id} onClick={() => setDirProfile(id)} className={`flex h-10 items-center justify-center gap-2 rounded-full text-sm font-bold transition-colors ${dirProfile === id ? "bg-brand-600 text-white shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {editing ? (
        <div className="px-3 pb-4">
          <button onClick={useMyLocation} disabled={locating} className={suggestion}>
            <span className={`${tile} bg-brand-50! text-brand-600!`}>
              {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}
            </span>
            <span className="text-[15px] font-bold text-ink-900">Use my location</span>
          </button>

          {!text.trim() && selectedRoute && (
            <>
              <div className="px-3 pb-1 pt-4 text-xs font-semibold text-ink-500">Stops on route {selectedRoute.Route}</div>
              {selectedRoute.busStops.map((stop) => (
                <button key={stop.stopId} onClick={() => choose({ label: stop.name, coords: stop.coords })} className={suggestion}>
                  <span className={tile}><BusFront className="h-5 w-5" /></span>
                  <span className="truncate text-sm font-semibold text-ink-900">{stop.name}</span>
                </button>
              ))}
            </>
          )}

          {network.stops.map(({ route, stop }) => (
            <button key={`${route.Route}-${stop.stopId}`} onClick={() => choose({ label: stop.name, coords: stop.coords })} className={suggestion}>
              <span className={tile}><BusFront className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">{stop.name}</span>
                <span className="block text-xs text-ink-500">Stop on route {route.Route}</span>
              </span>
            </button>
          ))}

          {places.map((place, i) => (
            <button key={`${place.label}-${i}`} onClick={() => choose(place)} className={suggestion}>
              <span className={tile}><MapPin className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">{place.label}</span>
                {place.detail && <span className="block truncate text-xs text-ink-500">{place.detail}</span>}
              </span>
            </button>
          ))}

          {loading && <div className="flex items-center gap-2 px-3 py-3 text-sm text-ink-500"><Loader2 className="h-4 w-4 animate-spin" /> Searching places…</div>}
          {failed && <div className="px-3 py-3 text-sm text-ink-500">Place search isn&apos;t answering right now. You can still pick a bus stop or your location.</div>}
          {text.trim().length >= 3 && !loading && !failed && places.length === 0 && network.stops.length === 0 && (
            <div className="px-3 py-3 text-sm text-ink-500">Nothing found for &ldquo;{text.trim()}&rdquo;.</div>
          )}
          {!text.trim() && !selectedRoute && <div className="px-3 py-3 text-sm text-ink-500">Type a place, landmark or bus stop.</div>}
        </div>
      ) : dirProfile === "transit" && dirFrom && dirTo ? (
        <TripPlans />
      ) : dirLoading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-500"><Loader2 className="h-5 w-5 animate-spin text-ink-900" /> Finding the best way…</div>
      ) : dirError ? (
        <div className="px-6 py-8 text-center text-sm text-ink-600">{dirError}</div>
      ) : dirResult ? (
        <div className="px-6 pb-6">
          <div className="flex items-baseline gap-2 border-b border-ink-200 pb-4">
            <span className="text-[30px] font-display font-bold text-ink-900">{formatDuration(dirResult.duration)}</span>
            <span className="text-[15px] text-ink-500">{formatDistance(dirResult.distance)} {dirResult.profile === "foot-walking" ? "on foot" : "by car"}</span>
          </div>
          <ol className="mt-4">
            <li className="flex items-center gap-3 pb-3 text-sm font-medium text-ink-900"><CircleDot className="h-4.5 w-4.5 shrink-0 text-ink-700" /> {dirFrom?.label}</li>
            {dirResult.steps.map((step, i) => (
              <li key={i} className="ml-[8px] flex gap-4 border-l-2 border-dashed border-ink-200 pb-3 pl-5">
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] text-ink-900">{step.instruction}</div>
                  {step.distance > 0 && <div className="text-sm text-ink-500">{formatDistance(step.distance)}</div>}
                </div>
              </li>
            ))}
            <li className="flex items-center gap-3 text-sm font-medium text-ink-900"><MapPin className="h-4.5 w-4.5 shrink-0 text-orange-500" /> {dirTo?.label}</li>
          </ol>
        </div>
      ) : (
        <div className="px-6 py-8 text-center text-sm text-ink-500">Choose a starting point and a destination to see the way.</div>
      )}
    </Panel>
  );
}
