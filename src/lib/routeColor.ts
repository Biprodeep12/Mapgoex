/** Each route gets its own colour, so its badge, line and stops read as one thing. */
export interface RouteColor {
  solid: string;
}

const PALETTE = ["#2553e8", "#7c3aed", "#0d9488", "#e2620d", "#db2777", "#0284c7"];

export function routeColor(routeId: string | undefined | null): RouteColor {
  let sum = 0;
  for (const char of routeId ?? "") sum += char.charCodeAt(0);
  return { solid: PALETTE[sum % PALETTE.length] };
}
