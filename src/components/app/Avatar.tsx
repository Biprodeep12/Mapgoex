/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { initials } from "@/lib/format";

/** Profile photo with initials as the fallback. Plain <img>: photos come from any host. */
export function Avatar({ name, src, size = 36 }: { name?: string | null; src?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  if (src && !broken) {
    return <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} style={style} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span style={style} className="flex shrink-0 items-center justify-center rounded-full bg-ink-800 font-semibold text-white" aria-hidden>
      {initials(name)}
    </span>
  );
}
