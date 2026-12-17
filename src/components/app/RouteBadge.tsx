import { routeColor } from "@/lib/routeColor";

const SIZES = {
  xs: "h-6 min-w-9 rounded-[3px] text-[13px]",
  sm: "h-8 min-w-11 rounded-[4px] text-base",
  md: "h-10 min-w-12 rounded-[5px] text-lg",
  lg: "h-12 min-w-14 rounded-md text-xl",
} as const;

/** The route number on its own colour. */
export function RouteBadge({ id, size = "md" }: { id: string; size?: keyof typeof SIZES }) {
  const color = routeColor(id);
  return (
    <span
      className={`flex shrink-0 items-center justify-center px-2 font-display font-bold leading-none text-white ${SIZES[size]}`}
      style={{ background: color.solid }}
    >
      {id}
    </span>
  );
}
