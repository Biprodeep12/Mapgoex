import { useEffect, useState } from "react";
import type { LngLat } from "@/types/bus";

export interface Weather {
  label: string;
  temperature: number;
  /** Rain, storms or fog: buses tend to run a few minutes late. */
  slow: boolean;
}

// WMO weather codes as used by open-meteo.com (no API key needed).
function describe(code: number): { label: string; slow: boolean } {
  if (code === 0) return { label: "Clear", slow: false };
  if (code <= 2) return { label: "Partly cloudy", slow: false };
  if (code === 3) return { label: "Cloudy", slow: false };
  if (code === 45 || code === 48) return { label: "Fog", slow: true };
  if (code >= 51 && code <= 57) return { label: "Drizzle", slow: true };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: "Rain", slow: true };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "Snow", slow: true };
  if (code >= 95) return { label: "Thunderstorm", slow: true };
  return { label: "Cloudy", slow: false };
}

export function useWeather(coords: LngLat | null): Weather | null {
  const [weather, setWeather] = useState<Weather | null>(null);
  const lng = coords?.[0];
  const lat = coords?.[1];

  useEffect(() => {
    setWeather(null);
    if (lng === undefined || lat === undefined) return;
    const controller = new AbortController();
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,weather_code`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        const current = data?.current;
        if (typeof current?.weather_code !== "number") return;
        setWeather({ ...describe(current.weather_code), temperature: Math.round(current.temperature_2m) });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [lng, lat]);

  return weather;
}
