import { useCallback, useEffect, useMemo, useRef } from "react";
import Map, { Layer, MapRef, Marker, Popup, Source } from "react-map-gl/maplibre";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { lineSlice, lineString, point } from "@turf/turf";
import { routeColor } from "@/lib/routeColor";
import { BusFront, Loader2, LocateFixed, MapPin, Minus, Navigation, Plus } from "lucide-react";
import { useMapContext } from "@/context/MapContext";
import { useLiveBus } from "@/context/LiveBusContext";

const MAP_STYLE = process.env.NEXT_PUBLIC_MAP_STYLE || "https://tiles.openfreemap.org/styles/liberty";
const KOLKATA = { longitude: 88.3639, latitude: 22.52, zoom: 11.3 };

/** Keep the route clear of what covers the map: nothing on wide screens (the list sits beside it), the search bar and sheet on phones. */
function mapPadding() {
  const wide = window.innerWidth >= 768;
  return wide ? { left: 60, top: 60, right: 70, bottom: 60 } : { left: 36, right: 36, top: 96, bottom: Math.round((window.innerHeight - 64) * 0.5) + 88 };
}

export default function MapView() {
  const {
    routes, selectedRoute, routeLine, routeLoading, selectRoute,
    focusedStopId, focusStop, followBus, setFollowBus,
    userLocation, locating, locate, flyTo,
    dirOpen, dirFrom, dirTo, dirResult, openDirections,
    ticketPreview, view, fitTo,
  } = useMapContext();
  const { bus, etas } = useLiveBus();
  const mapRef = useRef<MapRef>(null);

  // Camera moves requested by the rest of the app.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !view) return;
    const padding = mapPadding();
    if (view.kind === "fit") {
      const [w, s, e, n] = view.bbox;
      map.fitBounds([[w, s], [e, n]], { padding, maxZoom: 16, duration: 900 });
    } else {
      map.flyTo({ center: view.center, zoom: view.zoom ?? Math.max(map.getZoom(), 14.5), padding, duration: 900 });
    }
  }, [view]);

  useEffect(() => {
    if (followBus && bus) mapRef.current?.easeTo({ center: bus.coords, padding: mapPadding(), duration: 900 });
  }, [followBus, bus]);

  const routeFeature = useMemo(
    () => (routeLine ? ({ type: "Feature", properties: {}, geometry: routeLine.geometry } as const) : null),
    [routeLine],
  );

  const color = routeColor(selectedRoute?.Route);

  // The part of the route a ticket being booked would cover.
  const ticketFeature = useMemo(() => {
    if (!ticketPreview || !selectedRoute || !routeLine || ticketPreview.routeId !== selectedRoute.Route) return null;
    const from = selectedRoute.busStops.find((s) => s.stopId === ticketPreview.fromStopId);
    const to = selectedRoute.busStops.find((s) => s.stopId === ticketPreview.toStopId);
    if (!from || !to) return null;
    try {
      return lineSlice(point(from.coords), point(to.coords), lineString(routeLine.geometry.coordinates));
    } catch {
      return null;
    }
  }, [ticketPreview, selectedRoute, routeLine]);

  // Bring the previewed trip into view.
  useEffect(() => {
    if (ticketFeature) fitTo(ticketFeature.geometry.coordinates as [number, number][]);
  }, [ticketFeature, fitTo]);

  const dirFeature = useMemo(
    () => (dirOpen && dirResult ? ({ type: "Feature", properties: {}, geometry: dirResult.geometry } as const) : null),
    [dirOpen, dirResult],
  );

  const focusedStop = selectedRoute?.busStops.find((s) => s.stopId === focusedStopId) ?? null;
  const focusedEta = focusedStop ? etas[focusedStop.stopId] : undefined;

  const handleLocate = useCallback(async () => {
    const coords = userLocation ?? (await locate());
    if (coords) flyTo(coords, 15.5);
  }, [userLocation, locate, flyTo]);

  return (
    <div className="absolute inset-0 md:inset-auto md:bottom-4 md:left-[492px] md:right-4 md:top-[88px] md:overflow-hidden md:rounded-xl md:shadow-[0_2px_10px_rgb(0_0_0/0.08)]" style={{ "--route": color.solid } as React.CSSProperties}>
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        initialViewState={KOLKATA}
        mapStyle={MAP_STYLE}
        style={{ width: "100%", height: "100%" }}
        attributionControl={{ compact: true }}
        onDragStart={() => followBus && setFollowBus(false)}
        onClick={() => focusedStopId && focusStop(null)}
      >
        {routeFeature && (
          <Source id="route" type="geojson" data={routeFeature}>
            <Layer id="route-casing" type="line" layout={{ "line-cap": "round", "line-join": "round" }} paint={{ "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.9 }} />
            <Layer
              id="route-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": color.solid, "line-width": 5, "line-opacity": ticketFeature ? 0.35 : 1, ...(routeLine?.approximate ? { "line-dasharray": [1.5, 1.5] } : {}) }}
            />
          </Source>
        )}

        {ticketFeature && (
          <Source id="ticket" type="geojson" data={ticketFeature}>
            <Layer id="ticket-line" type="line" layout={{ "line-cap": "round", "line-join": "round" }} paint={{ "line-color": "#059669", "line-width": 6 }} />
          </Source>
        )}

        {dirFeature && (
          <Source id="directions" type="geojson" data={dirFeature}>
            <Layer id="directions-casing" type="line" layout={{ "line-cap": "round", "line-join": "round" }} paint={{ "line-color": "#ffffff", "line-width": 8, "line-opacity": 0.9 }} />
            <Layer
              id="directions-line"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": "#f97316", "line-width": 4.5, ...(dirResult?.profile === "foot-walking" ? { "line-dasharray": [0.6, 1.6] } : {}) }}
            />
          </Source>
        )}

        {/* With nothing selected, every route shows a tappable badge. */}
        {!selectedRoute && !dirOpen &&
          routes.map((route) => {
            // Routes often share a terminus, so the badge sits on the middle stop to keep them apart.
            const anchor = route.busStops[Math.floor(route.busStops.length / 2)]?.coords ?? route.startPoint.coords;
            return (
            <Marker key={route.Route} longitude={anchor[0]} latitude={anchor[1]} anchor="bottom">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void selectRoute(route);
                }}
                aria-label={`Open route ${route.Route}`}
                className="flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-sm font-bold text-ink-900 shadow-card transition-transform hover:scale-105 hover:border-brand-600 hover:text-brand-700"
              >
                {routeLoading === route.Route ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="h-2.5 w-2.5 rounded-full" style={{ background: routeColor(route.Route).solid }} />}
                {route.Route}
              </button>
            </Marker>
            );
          })}

        {selectedRoute?.busStops.map((stop, index) => {
          const terminal = index === 0 || index === selectedRoute.busStops.length - 1;
          const reached = etas[stop.stopId]?.reached;
          const focused = stop.stopId === focusedStopId;
          const inTicket = ticketPreview && (stop.stopId === ticketPreview.fromStopId || stop.stopId === ticketPreview.toStopId);
          return (
            <Marker key={stop.stopId} longitude={stop.coords[0]} latitude={stop.coords[1]} anchor="center" style={{ zIndex: focused ? 3 : terminal ? 2 : 1 }}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  focusStop(focused ? null : stop);
                }}
                aria-label={stop.name}
                className={`block rounded-full border-[3px] shadow-sm transition-transform hover:scale-125 ${terminal || focused || inTicket ? "h-4.5 w-4.5" : "h-3.5 w-3.5"} ${
                  inTicket ? "border-emerald-600 bg-white" : focused ? "border-(--route) bg-(--route)" : reached ? "border-ink-300 bg-ink-100" : "border-(--route) bg-white"
                }`}
              />
            </Marker>
          );
        })}

        {focusedStop && (
          <Popup longitude={focusedStop.coords[0]} latitude={focusedStop.coords[1]} anchor="bottom" offset={14} closeButton={false} closeOnClick={false} maxWidth="260px">
            <div className="px-3.5 py-3">
              <div className="text-sm font-semibold text-ink-900">{focusedStop.name}</div>
              <div className="mt-0.5 text-xs text-ink-500">
                {focusedEta?.reached ? `Bus passed${focusedEta.eta ? ` at ${focusedEta.eta}` : ""}` : focusedEta?.eta ? `Bus arrives about ${focusedEta.eta}` : `Route ${selectedRoute?.Route} stop`}
              </div>
              <button
                onClick={() => openDirections({ to: { label: focusedStop.name, coords: focusedStop.coords } })}
                className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-800"
              >
                <Navigation className="h-3.5 w-3.5" /> Directions to this stop
              </button>
            </div>
          </Popup>
        )}

        {selectedRoute && bus && (
          <Marker longitude={bus.coords[0]} latitude={bus.coords[1]} anchor="center" style={{ zIndex: 5 }}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFollowBus(!followBus);
              }}
              aria-label={followBus ? "Stop following the bus" : "Follow the bus"}
              className="relative flex h-10 w-10 items-center justify-center"
            >
              <span className="ping-soft absolute inset-1.5 rounded-full bg-(--route)" />
              <span className={`relative flex h-9 w-9 items-center justify-center rounded-full bg-(--route) text-white shadow-float ring-[3px] ${followBus ? "ring-amber-400" : "ring-white"}`}>
                <BusFront className="h-4.5 w-4.5" />
              </span>
            </button>
          </Marker>
        )}

        {dirOpen && dirFrom && (
          <Marker longitude={dirFrom.coords[0]} latitude={dirFrom.coords[1]} anchor="center" style={{ zIndex: 4 }}>
            <span className="block h-4.5 w-4.5 rounded-full border-[3px] border-white bg-ink-800 shadow-card" />
          </Marker>
        )}
        {dirOpen && dirTo && (
          <Marker longitude={dirTo.coords[0]} latitude={dirTo.coords[1]} anchor="bottom" style={{ zIndex: 4 }}>
            <MapPin className="h-9 w-9 fill-orange-500 text-white drop-shadow-md" strokeWidth={1.5} />
          </Marker>
        )}

        {userLocation && (
          <Marker longitude={userLocation[0]} latitude={userLocation[1]} anchor="center" style={{ zIndex: 4 }}>
            <span className="relative flex h-5 w-5 items-center justify-center" aria-label="Your location">
              <span className="ping-soft absolute inset-0 rounded-full bg-sky-400" />
              <span className="relative h-4 w-4 rounded-full border-[3px] border-white bg-sky-500 shadow-card" />
            </span>
          </Marker>
        )}
      </Map>

      <div className="absolute right-3 top-[80px] z-10 flex flex-col gap-2 md:right-5 md:top-5">
        <div className="hidden flex-col overflow-hidden rounded-lg border border-ink-200 bg-white shadow-float md:flex">
          <button onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in" className="flex h-10 w-10 items-center justify-center text-ink-700 hover:bg-ink-50">
            <Plus className="h-4.5 w-4.5" />
          </button>
          <span className="h-px bg-ink-100" />
          <button onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out" className="flex h-10 w-10 items-center justify-center text-ink-700 hover:bg-ink-50">
            <Minus className="h-4.5 w-4.5" />
          </button>
        </div>
        <button
          onClick={handleLocate}
          disabled={locating}
          aria-label="Show my location"
          className={`flex h-10 w-10 items-center justify-center rounded-lg border border-ink-200 bg-white shadow-float hover:bg-ink-50 ${userLocation ? "text-sky-600" : "text-ink-700"}`}
        >
          {locating ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <LocateFixed className="h-4.5 w-4.5" />}
        </button>
      </div>
    </div>
  );
}
