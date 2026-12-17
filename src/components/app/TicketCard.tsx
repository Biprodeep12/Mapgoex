/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ChevronDown, QrCode } from "lucide-react";
import { formatDateTime, isTicketExpired } from "@/lib/format";
import { routeColor } from "@/lib/routeColor";
import type { TicketItem } from "@/types/bus";

interface Props {
  ticket: TicketItem;
  riderName: string;
  /** Show the QR code straight away (right after booking). */
  defaultOpen?: boolean;
}

const validUntil = (iso: string) =>
  new Date(new Date(iso).getTime() + 24 * 3600 * 1000).toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit" });

/** A bus ticket: coloured stub with the route, then the trip, then the QR on a tear-off. */
export function TicketCard({ ticket, riderName, defaultOpen = false }: Props) {
  const expired = isTicketExpired(ticket.time);
  const [open, setOpen] = useState(defaultOpen);
  const [qr, setQr] = useState("");
  const color = expired ? "#9a9a9a" : routeColor(ticket.route).solid;

  useEffect(() => {
    if (!open || qr) return;
    const payload = JSON.stringify({ rider: riderName, route: ticket.route, from: ticket.source, to: ticket.destination, count: ticket.count, booked: ticket.time });
    QRCode.toDataURL(payload, { width: 440, margin: 1 }).then(setQr).catch(() => setQr(""));
  }, [open, qr, riderName, ticket]);

  return (
    <article className={`overflow-hidden rounded-lg ${expired ? "bg-ink-50 ring-1 ring-ink-200" : "bg-white shadow-[0_2px_12px_rgb(0_0_0/0.10)] ring-1 ring-ink-200"}`}>
      <div className="flex items-center justify-between px-4 py-2.5 text-white" style={{ background: color }}>
        <span className="text-lg font-display font-bold">{ticket.route}</span>
        <span className="text-xs font-semibold opacity-90">{expired ? "Expired" : `Valid till ${validUntil(ticket.time)}`}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <div className="text-xs font-medium text-ink-500">From</div>
          <div className={`truncate text-[15px] font-bold ${expired ? "text-ink-500" : "text-ink-900"}`}>{ticket.source}</div>
        </div>
        <div className="flex items-center gap-1" aria-hidden>
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          <span className="w-6 border-t-2 border-dotted border-ink-300" />
          <span className="h-2 w-2 rounded-full border-2" style={{ borderColor: color }} />
        </div>
        <div className="min-w-0 text-right">
          <div className="text-xs font-medium text-ink-500">To</div>
          <div className={`truncate text-[15px] font-bold ${expired ? "text-ink-500" : "text-ink-900"}`}>{ticket.destination}</div>
        </div>
      </div>
      <div className="flex items-center justify-between px-4 pb-3.5 pt-2 text-xs text-ink-500">
        <span>{ticket.count} {ticket.count > 1 ? "passengers" : "passenger"} · {formatDateTime(ticket.time)}</span>
        <span className={`text-base font-display font-bold ${expired ? "text-ink-500" : "text-ink-900"}`}>₹{ticket.payment}</span>
      </div>

      {!expired && (
        <>
          {/* Tear line with notches */}
          <div className="mx-4 border-t-2 border-dashed border-ink-200" />
          <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Hide QR code" : "Show QR code"} className="flex w-full items-center justify-center gap-2 py-2.5 text-sm font-bold text-ink-900 hover:bg-ink-50">
            <QrCode className="h-4.5 w-4.5" /> {open ? "Hide code" : "Show code to conductor"}
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <div className="flex flex-col items-center gap-2 px-4 pb-4">
              {qr ? <img src={qr} alt="Ticket QR code" width={200} height={200} className="rounded-xl bg-white p-2 ring-1 ring-ink-200" /> : <div className="h-[200px] w-[200px] animate-pulse rounded-xl bg-ink-100" />}
              <p className="text-center text-xs text-ink-500">Show this to the conductor when you board.</p>
            </div>
          )}
        </>
      )}
    </article>
  );
}
