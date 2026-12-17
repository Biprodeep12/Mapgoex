import { useCallback, useEffect, useState } from "react";

const KEY = "savedRoutes";
const EVENT = "saved-routes-change";

function read(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Routes the rider has saved with the heart. Kept on this device only. */
export function useSaved() {
  const [saved, setSaved] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setSaved(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  /** Returns true when the route is now saved. */
  const toggle = useCallback((routeId: string) => {
    const list = read();
    const next = list.includes(routeId) ? list.filter((id) => id !== routeId) : [...list, routeId];
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
    return next.includes(routeId);
  }, []);

  return { saved, isSaved: (routeId: string) => saved.includes(routeId), toggle };
}
