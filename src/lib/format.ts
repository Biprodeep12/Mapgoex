import { TICKET_VALID_MS } from "./fare";

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters)) return "–";
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return "–";
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatDateTime(value: string | number | Date): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Reviews saved before the revamp hold a locale date string; newer ones hold ISO. */
export function formatReviewDate(value?: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }
  return value;
}

export function isTicketExpired(time: string | number | Date): boolean {
  const t = new Date(time).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t >= TICKET_VALID_MS;
}

export function initials(name?: string | null): string {
  const parts = (name || "Guest").trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "G";
}
