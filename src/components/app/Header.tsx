import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { BusFront, Globe, Loader2, MapPin, Menu, Navigation, Search, User, X } from "lucide-react";
import { useAuth } from "@/context/userContext";
import { useMapContext } from "@/context/MapContext";
import { useUI } from "@/context/UIContext";
import { matchNetwork, usePlaceSearch } from "@/lib/usePlaceSearch";
import { AccountMenu } from "./AccountMenu";
import { Avatar } from "./Avatar";
import { RouteBadge } from "./RouteBadge";

/**
 * Wide screens: a white bar with the logo, a centred pill search and the account menu.
 * Phones: just the pill search floating over the map (the rest lives in the tab bar).
 */
export function Header() {
  const { routes, selectRoute, routeLoading, focusStop, openDirections, flyTo, clearRoute, closeDirections, dirOpen, userLocation } = useMapContext();
  const { user } = useAuth();
  const { setLanguageOpen } = useUI();

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const network = matchNetwork(routes, query);
  const { places, loading, failed } = usePlaceSearch(query);
  const hasQuery = query.trim().length > 0;
  const nothing = hasQuery && !loading && network.routes.length === 0 && network.stops.length === 0 && places.length === 0;

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!searchRef.current?.contains(e.target as Node)) setOpen(false);
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMenuOpen(false);
        inputRef.current?.blur();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const done = () => {
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  // Trips start from where the rider is, once we know it.
  const here = userLocation ? { from: { label: "Your location", coords: userLocation } } : undefined;

  const goHome = () => {
    if (dirOpen) closeDirections();
    clearRoute();
  };

  const row = "flex w-full items-center gap-4 rounded-lg px-3 py-2.5 text-left hover:bg-ink-50";
  const tile = "flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-900";
  const heading = "px-3 pb-1 pt-3 text-[11px] font-semibold text-ink-400";

  return (
    <header className="pointer-events-none fixed inset-x-3 top-3 z-30 md:pointer-events-auto md:inset-x-0 md:top-0 md:flex md:h-[88px] md:items-center md:bg-canvas md:px-6 lg:px-8">
      <button onClick={goHome} className="hidden shrink-0 items-center gap-2 md:flex md:w-[220px]" aria-label="MapGeox home">
        <Image src="/logo.svg" width={34} height={34} alt="" priority />
        <span className="font-display text-[26px] font-bold leading-none tracking-[-0.01em] text-brand-600">mapgeox</span>
      </button>

      <div ref={searchRef} className="pointer-events-auto relative md:mx-auto md:w-full md:max-w-[560px]">
        <div className="flex h-14 items-center rounded-full border-0 bg-white pl-4 pr-2 shadow-[0_2px_12px_rgb(0_0_0/0.12)] md:shadow-[0_1px_4px_rgb(0_0_0/0.08)] transition-shadow focus-within:shadow-card hover:shadow-card md:h-16 md:pl-8">
          <Search className="h-5 w-5 shrink-0 text-ink-900 md:hidden" strokeWidth={2.5} />
          <label className="flex min-w-0 flex-1 flex-col justify-center px-3 md:px-0">
            <span className="hidden text-xs font-display font-bold text-ink-900 md:block">Where to?</span>
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              placeholder="Where to? Stop, place or route"
              aria-label="Search routes, stops or places"
              className="focus-bare w-full min-w-0 bg-transparent text-[15px] font-semibold text-ink-900 outline-none placeholder:font-normal placeholder:text-ink-500 md:text-sm"
            />
          </label>
          {hasQuery && (
            <button onClick={() => { setQuery(""); inputRef.current?.focus(); }} aria-label="Clear search" className="icon-btn h-8 w-8 bg-ink-100 text-ink-700 hover:bg-ink-200">
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => (hasQuery ? setOpen(true) : inputRef.current?.focus())}
            aria-label="Search"
            className="ml-2 hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition-colors hover:bg-brand-700 md:flex"
          >
            {loading ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Search className="h-4.5 w-4.5" strokeWidth={3} />}
          </button>
        </div>

        {open && (
          <div className="pop-in scroll-thin absolute inset-x-0 top-full mt-3 max-h-[min(70dvh,560px)] overflow-y-auto rounded-xl bg-white p-3 shadow-[0_8px_28px_rgb(0_0_0/0.16)]">
            {!hasQuery && (
              <>
                <div className={heading}>Get started</div>
                <button onClick={() => { openDirections(here); done(); }} className={row}>
                  <span className={tile}><Navigation className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink-900">Plan a trip</span>
                    <span className="block text-sm text-ink-500">Which bus to take, where to board and the fare</span>
                  </span>
                </button>
                <div className={heading}>Bus routes</div>
                {routes.map((route) => (
                  <button key={route.Route} disabled={!!routeLoading} onClick={() => { void selectRoute(route); done(); }} className={row}>
                    <RouteBadge id={route.Route} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-ink-900">{route.startPoint.name} → {route.endPoint.name}</span>
                      <span className="block text-sm text-ink-500">{route.busStops.length} stops</span>
                    </span>
                  </button>
                ))}
              </>
            )}

            {network.routes.length > 0 && (
              <>
                <div className={heading}>Bus routes</div>
                {network.routes.map((route) => (
                  <button key={route.Route} disabled={!!routeLoading} onClick={() => { void selectRoute(route); done(); }} className={row}>
                    <RouteBadge id={route.Route} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-ink-900">{route.startPoint.name} → {route.endPoint.name}</span>
                      <span className="block text-sm text-ink-500">{route.busStops.length} stops</span>
                    </span>
                  </button>
                ))}
              </>
            )}

            {network.stops.length > 0 && (
              <>
                <div className={heading}>Bus stops</div>
                {network.stops.map(({ route, stop }) => (
                  <button
                    key={`${route.Route}-${stop.stopId}`}
                    disabled={!!routeLoading}
                    onClick={async () => { done(); await selectRoute(route); focusStop(stop); }}
                    className={row}
                  >
                    <span className={tile}><BusFront className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-ink-900">{stop.name}</span>
                      <span className="block text-sm text-ink-500">Stop on route {route.Route}</span>
                    </span>
                  </button>
                ))}
              </>
            )}

            {places.length > 0 && (
              <>
                <div className={heading}>Places</div>
                {places.map((place, i) => (
                  <button key={`${place.label}-${i}`} onClick={() => { openDirections({ ...here, to: place }); flyTo(place.coords, 15); done(); }} className={row}>
                    <span className={tile}><MapPin className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-ink-900">{place.label}</span>
                      {place.detail && <span className="block truncate text-sm text-ink-500">{place.detail}</span>}
                    </span>
                  </button>
                ))}
              </>
            )}

            {hasQuery && loading && places.length === 0 && <div className="flex items-center gap-2 px-3 py-3 text-sm text-ink-500"><Loader2 className="h-4 w-4 animate-spin" /> Searching places…</div>}
            {hasQuery && failed && <div className="px-3 py-3 text-sm text-ink-500">Place search isn&apos;t answering right now. Routes and stops still work.</div>}
            {nothing && !failed && (
              <div className="px-3 py-6 text-center text-sm text-ink-500">
                Nothing found for &ldquo;{query.trim()}&rdquo;. Try a stop name, a route like A15, or a landmark.
              </div>
            )}
          </div>
        )}
      </div>

      <div className="hidden shrink-0 items-center justify-end gap-1 md:flex md:w-[220px]">
        <button onClick={() => setLanguageOpen(true)} aria-label="Language" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-900 shadow-[0_1px_4px_rgb(0_0_0/0.08)] hover:shadow-card">
          <Globe className="h-4.5 w-4.5" />
        </button>
        <div ref={menuRef} className="relative">
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Account menu"
            aria-expanded={menuOpen}
            className="flex h-11 items-center gap-3 rounded-full bg-white pl-3.5 pr-1.5 shadow-[0_1px_4px_rgb(0_0_0/0.08)] transition-shadow hover:shadow-card"
          >
            <Menu className="h-4 w-4 text-ink-800" strokeWidth={2.5} />
            {user ? (
              <Avatar name={user.displayName || user.email} src={user.photoURL} size={32} />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-500 text-white"><User className="h-4.5 w-4.5" fill="currentColor" /></span>
            )}
          </button>
          {menuOpen && (
            <div className="pop-in absolute right-0 top-full z-40 mt-2 w-60 overflow-hidden rounded-xl border border-ink-200 bg-white shadow-card">
              <AccountMenu onDone={() => setMenuOpen(false)} />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
