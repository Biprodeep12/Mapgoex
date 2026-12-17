import type { LineString } from "geojson";

export type LngLat = [number, number];

export interface BusStop {
  stopId: string;
  name: string;
  coords: LngLat;
}

export interface BusData {
  Route: string;
  rating: number;
  startPoint: { name: string; coords: LngLat };
  endPoint: { name: string; coords: LngLat };
  busStops: BusStop[];
}

export interface Place {
  label: string;
  detail?: string;
  coords: LngLat;
}

export type TravelProfile = "driving-car" | "foot-walking";
/** How the rider wants to travel in the planner: by bus, or straight walking / driving directions. */
export type TravelMode = "transit" | TravelProfile;

export interface DirectionStep {
  instruction: string;
  distance: number;
  duration: number;
}

export interface Directions {
  geometry: LineString;
  /** metres */
  distance: number;
  /** seconds */
  duration: number;
  steps: DirectionStep[];
  profile: TravelProfile;
}

export interface TicketItem {
  route: string;
  count: number;
  source: string;
  destination: string;
  payment: number;
  time: string;
}

export interface Review {
  userImage?: string;
  userName: string;
  time?: string;
  rating: number;
  comment?: string;
}
