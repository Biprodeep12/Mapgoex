import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useLiveBus } from "./LiveBusContext";
import { useUI } from "./UIContext";
import type { BusData, BusStop, Directions, LngLat, Place, TravelMode } from "@/types/bus";

export type Bbox = [number, number, number, number];
export type ViewCommand = { n: number } & ({ kind: "fly"; center: LngLat; zoom?: number } | { kind: "fit"; bbox: Bbox });

export interface TicketPreview {
  routeId: string;
  fromStopId: string;
  toStopId: string;
}

interface MapContextType {
  routes: BusData[];
  routesLoading: boolean;
  routesError: string;
  reloadRoutes: () => void;

  selectedRoute: BusData | null;
  /** Road geometry of the selected route; approximate is true when it is only a straight line through the stops. */
  routeLine: (Directions & { approximate?: boolean }) | null;
  routeLoading: string;
  selectRoute: (route: BusData) => Promise<void>;
  clearRoute: () => void;

  focusedStopId: string | null;
  focusStop: (stop: BusStop | null) => void;
  followBus: boolean;
  setFollowBus: (follow: boolean) => void;

  userLocation: LngLat | null;
  locating: boolean;
  locate: () => Promise<LngLat | null>;

  dirOpen: boolean;
  dirFrom: Place | null;
  dirTo: Place | null;
  dirProfile: TravelMode;
  dirResult: Directions | null;
  dirLoading: boolean;
  dirError: string;
  openDirections: (preset?: { from?: Place | null; to?: Place | null }) => void;
  setDirFrom: (place: Place | null) => void;
  setDirTo: (place: Place | null) => void;
  setDirProfile: (profile: TravelMode) => void;
  swapDirections: () => void;
  closeDirections: () => void;

  ticketPreview: TicketPreview | null;
  setTicketPreview: (preview: TicketPreview | null) => void;

  view: ViewCommand | null;
  flyTo: (center: LngLat, zoom?: number) => void;
  fitTo: (coords: LngLat[]) => void;
}

const MapContext = createContext<MapContextType | undefined>(undefined);

function bboxOf(coords: LngLat[]): Bbox {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lng, lat] of coords) {
    w = Math.min(w, lng);
    e = Math.max(e, lng);
    s = Math.min(s, lat);
    n = Math.max(n, lat);
  }
  return [w, s, e, n];
}

function metresBetween(a: LngLat, b: LngLat): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** Used when no routing service answers: join the stops with straight lines. */
function straightLine(stops: BusStop[]): Directions & { approximate: boolean } {
  const coordinates = stops.map((s) => s.coords);
  const distance = coordinates.slice(1).reduce((sum, c, i) => sum + metresBetween(coordinates[i], c), 0);
  return { geometry: { type: "LineString", coordinates }, distance, duration: distance / (20 / 3.6), steps: [], profile: "driving-car", approximate: true };
}

export function MapProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useUI();
  const { watchRoute } = useLiveBus();

  const [routes, setRoutes] = useState<BusData[]>([]);
  const [routesLoading, setRoutesLoading] = useState(true);
  const [routesError, setRoutesError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [selectedRoute, setSelectedRoute] = useState<BusData | null>(null);
  const [routeLine, setRouteLine] = useState<MapContextType["routeLine"]>(null);
  const [routeLoading, setRouteLoading] = useState("");
  const [focusedStopId, setFocusedStopId] = useState<string | null>(null);
  const [followBus, setFollowBus] = useState(false);

  const [userLocation, setUserLocation] = useState<LngLat | null>(null);
  const [locating, setLocating] = useState(false);

  const [dirOpen, setDirOpen] = useState(false);
  const [dirFrom, setDirFrom] = useState<Place | null>(null);
  const [dirTo, setDirTo] = useState<Place | null>(null);
  const [dirProfile, setDirProfile] = useState<TravelMode>("transit");
  const [dirResult, setDirResult] = useState<Directions | null>(null);
  const [dirLoading, setDirLoading] = useState(false);
  const [dirError, setDirError] = useState("");

  const [ticketPreview, setTicketPreview] = useState<TicketPreview | null>(null);
  const [view, setView] = useState<ViewCommand | null>(null);
  const viewCount = useRef(0);
  const selectCount = useRef(0);

  const flyTo = useCallback((center: LngLat, zoom?: number) => setView({ kind: "fly", center, zoom, n: ++viewCount.current }), []);
  const fitTo = useCallback((coords: LngLat[]) => {
    if (coords.length === 0) return;
    if (coords.length === 1) return setView({ kind: "fly", center: coords[0], zoom: 15, n: ++viewCount.current });
    setView({ kind: "fit", bbox: bboxOf(coords), n: ++viewCount.current });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setRoutesLoading(true);
    setRoutesError("");
    api<BusData[]>("/api/bus")
      .then((data) => !cancelled && setRoutes(data))
      .catch((error: Error) => !cancelled && setRoutesError(error.message))
      .finally(() => !cancelled && setRoutesLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);
  const reloadRoutes = useCallback(() => setReloadKey((k) => k + 1), []);

  const selectRoute = useCallback(
    async (route: BusData) => {
      const turn = ++selectCount.current;
      setRouteLoading(route.Route);
      try {
        let line: MapContextType["routeLine"];
        try {
          line = await api<Directions>("/api/route", {
            method: "POST",
            body: { coordinates: route.busStops.map((s) => s.coords), busLine: true },
          });
        } catch {
          line = straightLine(route.busStops);
          toast("Couldn't load the road route, so the map shows straight lines between stops.", "error");
        }
        if (turn !== selectCount.current) return;
        setSelectedRoute(route);
        setRouteLine(line);
        setFocusedStopId(null);
        setFollowBus(false);
        setTicketPreview(null);
        watchRoute(route.Route);
        fitTo(line.geometry.coordinates as LngLat[]);
      } finally {
        if (turn === selectCount.current) setRouteLoading("");
      }
    },
    [fitTo, toast, watchRoute],
  );

  const clearRoute = useCallback(() => {
    selectCount.current++;
    setSelectedRoute(null);
    setRouteLine(null);
    setRouteLoading("");
    setFocusedStopId(null);
    setFollowBus(false);
    setTicketPreview(null);
    watchRoute("");
  }, [watchRoute]);

  const focusStop = useCallback(
    (stop: BusStop | null) => {
      setFocusedStopId(stop?.stopId ?? null);
      if (stop) {
        setFollowBus(false);
        flyTo(stop.coords, 16);
      }
    },
    [flyTo],
  );

  const locate = useCallback((): Promise<LngLat | null> => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast("This browser can't share your location.", "error");
      return Promise.resolve(null);
    }
    setLocating(true);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords: LngLat = [pos.coords.longitude, pos.coords.latitude];
          setUserLocation(coords);
          setLocating(false);
          resolve(coords);
        },
        (err) => {
          setLocating(false);
          toast(
            err.code === err.PERMISSION_DENIED
              ? "Location is blocked. Allow it for this site in your browser settings and try again."
              : "Couldn't find your location. Check that location is switched on and try again.",
            "error",
          );
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
      );
    });
  }, [toast]);

  const openDirections = useCallback((preset?: { from?: Place | null; to?: Place | null }) => {
    if (preset && "from" in preset) setDirFrom(preset.from ?? null);
    if (preset && "to" in preset) setDirTo(preset.to ?? null);
    setFollowBus(false);
    setDirOpen(true);
  }, []);

  const closeDirections = useCallback(() => {
    setDirOpen(false);
    setDirFrom(null);
    setDirTo(null);
    setDirResult(null);
    setDirError("");
  }, []);

  const swapDirections = useCallback(() => {
    setDirFrom(dirTo);
    setDirTo(dirFrom);
  }, [dirFrom, dirTo]);

  // Look up directions whenever both ends and the travel mode are known.
  useEffect(() => {
    setDirResult(null);
    setDirError("");
    if (!dirOpen || !dirFrom || !dirTo) {
      setDirLoading(false);
      return;
    }
    if (metresBetween(dirFrom.coords, dirTo.coords) < 5) {
      setDirLoading(false);
      setDirError("The start and the destination are the same place.");
      return;
    }
    if (dirProfile === "transit") {
      // Bus trips are planned on the device from the route data; just frame both ends.
      setDirLoading(false);
      fitTo([dirFrom.coords, dirTo.coords]);
      return;
    }
    const controller = new AbortController();
    setDirLoading(true);
    api<Directions>("/api/route", {
      method: "POST",
      body: { coordinates: [dirFrom.coords, dirTo.coords], profile: dirProfile },
      signal: controller.signal,
    })
      .then((result) => {
        setDirResult(result);
        setDirLoading(false);
        fitTo(result.geometry.coordinates as LngLat[]);
      })
      .catch((error: Error) => {
        if (error.name === "AbortError") return;
        setDirError(error.message);
        setDirLoading(false);
      });
    return () => controller.abort();
  }, [dirOpen, dirFrom, dirTo, dirProfile, fitTo]);

  const value = useMemo(
    () => ({
      routes, routesLoading, routesError, reloadRoutes,
      selectedRoute, routeLine, routeLoading, selectRoute, clearRoute,
      focusedStopId, focusStop, followBus, setFollowBus,
      userLocation, locating, locate,
      dirOpen, dirFrom, dirTo, dirProfile, dirResult, dirLoading, dirError,
      openDirections, setDirFrom, setDirTo, setDirProfile, swapDirections, closeDirections,
      ticketPreview, setTicketPreview,
      view, flyTo, fitTo,
    }),
    [
      routes, routesLoading, routesError, reloadRoutes,
      selectedRoute, routeLine, routeLoading, selectRoute, clearRoute,
      focusedStopId, focusStop, followBus,
      userLocation, locating, locate,
      dirOpen, dirFrom, dirTo, dirProfile, dirResult, dirLoading, dirError,
      openDirections, swapDirections, closeDirections,
      ticketPreview, view, flyTo, fitTo,
    ],
  );

  return <MapContext.Provider value={value}>{children}</MapContext.Provider>;
}

export function useMapContext() {
  const ctx = useContext(MapContext);
  if (!ctx) throw new Error("useMapContext must be used within MapProvider");
  return ctx;
}
