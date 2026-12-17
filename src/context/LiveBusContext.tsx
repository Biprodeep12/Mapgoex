import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import type { LngLat } from "@/types/bus";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "https://maggeoxserver.onrender.com";

export interface StopEta {
  stopId: string;
  eta: string | null;
  etaSeconds: number | null;
  reached: boolean;
}

export interface LiveBus {
  coords: LngLat;
  heading: number | null;
  speedKmh: number;
}

/** connecting: waiting for the live server (it sleeps when idle and takes ~30s to wake). */
export type ServerStatus = "connecting" | "online" | "offline";
/** waiting: subscribed, nothing heard yet. idle: no bus is running on the route. */
export type TripStatus = "waiting" | "idle" | "starting" | "running" | "finished";

interface LiveBusContextType {
  serverStatus: ServerStatus;
  routeId: string;
  watchRoute: (routeId: string) => void;
  bus: LiveBus | null;
  etas: Record<string, StopEta>;
  tripStatus: TripStatus;
  startTrip: (routeId?: string) => void;
  /** Which routes currently have a bus running, as far as this client has heard. */
  running: Record<string, boolean>;
  logs: string[];
}

const LiveBusContext = createContext<LiveBusContextType | null>(null);
const IDLE_AFTER_MS = 5000;

export function LiveBusProvider({ children }: { children: React.ReactNode }) {
  const [serverStatus, setServerStatus] = useState<ServerStatus>("connecting");
  const [routeId, setRouteId] = useState("");
  const [bus, setBus] = useState<LiveBus | null>(null);
  const [etas, setEtas] = useState<Record<string, StopEta>>({});
  const [tripStatus, setTripStatus] = useState<TripStatus>("waiting");
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const [logs, setLogs] = useState<string[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const routeRef = useRef("");

  const log = useCallback((text: string) => {
    const time = new Date().toLocaleTimeString("en-IN", { hour12: false });
    setLogs((list) => [...list.slice(-199), `${time}  ${text}`]);
  }, []);

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ["websocket", "polling"], reconnectionDelayMax: 10000 });
    socketRef.current = socket;
    log("Connecting to the live server…");

    socket.on("connect", () => {
      setServerStatus("online");
      log("Connected to the live server");
    });
    socket.on("disconnect", () => {
      setServerStatus("connecting");
      log("Lost the live server, reconnecting…");
    });
    socket.io.on("reconnect_failed", () => setServerStatus("offline"));

    const markRunning = (id: string, value: boolean) => setRunning((r) => (r[id] === value ? r : { ...r, [id]: value }));

    socket.on("simulationStatus", (data: { routeId: string; running: boolean }) => {
      markRunning(data.routeId, data.running);
      if (data.routeId === routeRef.current && !data.running) setTripStatus((s) => (s === "starting" || s === "finished" ? s : "idle"));
    });
    socket.on("simulationStarted", (data: { routeId: string }) => {
      markRunning(data.routeId, true);
      log(`Bus started on route ${data.routeId}`);
      if (data.routeId === routeRef.current) setTripStatus("running");
    });
    socket.on("simulationFinished", (data: { routeId: string }) => {
      markRunning(data.routeId, false);
      log(`Bus reached the last stop on route ${data.routeId}`);
      if (data.routeId === routeRef.current) setTripStatus("finished");
    });
    socket.on("error", (err: { message?: string }) => {
      log(`Server error: ${err?.message || "unknown"}`);
      setTripStatus((s) => (s === "starting" ? "idle" : s));
    });
    socket.on("locationUpdate", (data: { busId: string; coords: LngLat; heading?: number | null; speedKmh: number; finished?: boolean }) => {
      if (data.busId !== routeRef.current) return;
      const [lng, lat] = data.coords ?? [];
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
      setBus({ coords: [lng, lat], heading: data.heading ?? null, speedKmh: data.speedKmh });
      markRunning(data.busId, !data.finished);
      setTripStatus(data.finished ? "finished" : "running");
    });
    socket.on("busStopInfo", (data: { routeId?: string; stops: StopEta[] }) => {
      if (data.routeId && data.routeId !== routeRef.current) return;
      setEtas(Object.fromEntries((data.stops ?? []).map((s) => [s.stopId, s])));
    });

    return () => {
      socket.disconnect();
    };
  }, [log]);

  // Follow one route at a time; leaving a route drops its bus and arrival times.
  useEffect(() => {
    routeRef.current = routeId;
    setBus(null);
    setEtas({});
    setTripStatus("waiting");
    if (!routeId || serverStatus !== "online") return;

    const socket = socketRef.current;
    socket?.emit("subscribe", routeId);
    // Older servers never say "nothing is running", so decide after a short wait.
    const timer = setTimeout(() => setTripStatus((s) => (s === "waiting" ? "idle" : s)), IDLE_AFTER_MS);
    return () => {
      clearTimeout(timer);
      socket?.emit("unsubscribe", routeId);
    };
  }, [routeId, serverStatus]);

  const watchRoute = useCallback((id: string) => setRouteId(id), []);

  const startTrip = useCallback(
    (id?: string) => {
      const target = id || routeRef.current;
      if (!target || !socketRef.current?.connected) return;
      socketRef.current.emit("startSimulation", { routeId: target });
      log(`Asked the server to start a bus on route ${target}`);
      if (target === routeRef.current) {
        setTripStatus("starting");
        // Give up waiting if the server never confirms.
        setTimeout(() => setTripStatus((s) => (s === "starting" ? "idle" : s)), 25000);
      }
    },
    [log],
  );

  const value = useMemo(
    () => ({ serverStatus, routeId, watchRoute, bus, etas, tripStatus, startTrip, running, logs }),
    [serverStatus, routeId, watchRoute, bus, etas, tripStatus, startTrip, running, logs],
  );

  return <LiveBusContext.Provider value={value}>{children}</LiveBusContext.Provider>;
}

export function useLiveBus() {
  const ctx = useContext(LiveBusContext);
  if (!ctx) throw new Error("useLiveBus must be used inside LiveBusProvider");
  return ctx;
}
