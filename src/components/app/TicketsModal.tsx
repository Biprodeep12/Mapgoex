import { useMemo, useState } from "react";
import { CircleCheck, Loader2, Map as MapIcon, Minus, Plus, RefreshCw } from "lucide-react";
import { useAuth } from "@/context/userContext";
import { useMapContext } from "@/context/MapContext";
import { useUI } from "@/context/UIContext";
import { Modal } from "@/components/ui/Modal";
import { Dropdown, DropdownOption } from "@/components/ui/Dropdown";
import { api } from "@/lib/api";
import { FARE, farePerTicket } from "@/lib/fare";
import { isTicketExpired } from "@/lib/format";
import type { TicketItem } from "@/types/bus";
import { RouteBadge } from "./RouteBadge";
import { TicketCard } from "./TicketCard";

export function TicketsModal() {
  const { ticketsTab, openTickets, closeTickets, draft, setDraft, resetDraft, setAuthOpen, toast } = useUI();
  const { user, tickets, ticketsLoading, ticketsError, loadTickets, addTicket } = useAuth();
  const { routes, selectedRoute, selectRoute, setTicketPreview } = useMapContext();
  const [paying, setPaying] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [booked, setBooked] = useState<TicketItem | null>(null);

  const route = routes.find((r) => r.Route === draft.routeId) ?? selectedRoute ?? (routes.length === 1 ? routes[0] : null);
  const stops = useMemo(() => route?.busStops ?? [], [route]);
  const fromIndex = stops.findIndex((s) => s.stopId === draft.fromStopId);
  const toIndex = stops.findIndex((s) => s.stopId === draft.toStopId);
  const ready = !!route && fromIndex >= 0 && toIndex >= 0 && fromIndex !== toIndex;
  const each = ready ? farePerTicket(Math.abs(toIndex - fromIndex)) : 0;
  const total = each * draft.count;

  // Stops in ride order; the stop picked on the other side can't be picked again.
  const stopOptions = (otherId: string): DropdownOption[] =>
    stops.map((stop, i) => ({
      value: stop.stopId,
      label: stop.name,
      detail: i === 0 ? "First stop" : i === stops.length - 1 ? "Last stop" : undefined,
      disabled: stop.stopId === otherId,
      lead: <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink-100 text-xs font-semibold tabular-nums text-ink-600">{i + 1}</span>,
    }));

  if (!ticketsTab) return null;

  const riderName = user?.displayName || user?.email || "Rider";
  const active = tickets.filter((t) => !isTicketExpired(t.time));
  const past = tickets.filter((t) => isTicketExpired(t.time));

  const close = () => {
    setBooked(null);
    closeTickets();
  };

  const pay = async () => {
    if (!user) return setAuthOpen(true);
    if (!route || !ready) return;
    setPaying(true);
    try {
      const ticket = await api<TicketItem>("/api/tickets", {
        method: "POST",
        authed: true,
        body: { route: route.Route, fromStopId: draft.fromStopId, toStopId: draft.toStopId, count: draft.count },
      });
      addTicket(ticket);
      setBooked(ticket);
      setTicketPreview(null);
      resetDraft();
    } catch (error) {
      toast((error as Error).message, "error");
    } finally {
      setPaying(false);
    }
  };

  const previewOnMap = async () => {
    if (!route || !ready) return;
    setPreviewing(true);
    if (selectedRoute?.Route !== route.Route) await selectRoute(route);
    setTicketPreview({ routeId: route.Route, fromStopId: draft.fromStopId, toStopId: draft.toStopId });
    setPreviewing(false);
    closeTickets();
  };

  const tabs = (
    <div className="grid grid-cols-2 gap-1 rounded-full bg-ink-100 p-1" role="tablist">
      {([["book", "Book a ticket"], ["mine", active.length ? `My tickets (${active.length})` : "My tickets"]] as const).map(([key, label]) => (
        <button key={key} role="tab" aria-selected={ticketsTab === key} onClick={() => { setBooked(null); openTickets(key); }} className={`h-10 rounded-full text-sm font-bold transition-colors ${ticketsTab === key ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900"}`}>
          {label}
        </button>
      ))}
    </div>
  );

  let body: React.ReactNode;
  let footer: React.ReactNode = null;

  if (booked) {
    body = (
      <div className="space-y-4 p-5">
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50"><CircleCheck className="h-9 w-9 text-emerald-600" strokeWidth={2.5} /></span>
          <div className="text-[22px] font-display font-bold text-ink-900">Paid ₹{booked.payment}. You&apos;re booked!</div>
          <p className="text-sm text-ink-500">Your ticket is saved under My tickets.</p>
        </div>
        <TicketCard ticket={booked} riderName={riderName} defaultOpen />
      </div>
    );
    footer = (
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => setBooked(null)} className="btn btn-ghost">Book another</button>
        <button onClick={close} className="btn btn-primary">Done</button>
      </div>
    );
  } else if (ticketsTab === "book") {
    body = (
      <div className="space-y-5 p-6">
        {tabs}
        {routes.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-500">Bus routes are still loading. Try again in a moment.</p>
        ) : (
          <>
            <div className="rounded-lg border-2 border-ink-200 transition-colors focus-within:border-brand-600 has-[[aria-expanded=true]]:border-brand-600">
              <Dropdown
                label="Route"
                placeholder="Choose a route"
                value={route?.Route ?? ""}
                onChange={(id) => setDraft({ routeId: id, fromStopId: "", toStopId: "" })}
                options={routes.map((r) => ({
                  value: r.Route,
                  label: `${r.startPoint.name} → ${r.endPoint.name}`,
                  detail: `${r.busStops.length} stops`,
                  lead: <RouteBadge id={r.Route} size="xs" />,
                }))}
                className="rounded-t-md"
              />
              <div className="grid grid-cols-2 border-t-2 border-ink-200">
                <Dropdown
                  label="From"
                  placeholder="Boarding stop"
                  value={draft.fromStopId}
                  disabled={!route}
                  onChange={(id) => setDraft({ routeId: route?.Route ?? "", fromStopId: id })}
                  options={stopOptions(draft.toStopId)}
                  className="rounded-bl-md"
                />
                <div className="min-w-0 border-l-2 border-ink-200">
                  <Dropdown
                    label="To"
                    placeholder="Getting off at"
                    value={draft.toStopId}
                    disabled={!route}
                    onChange={(id) => setDraft({ routeId: route?.Route ?? "", toStopId: id })}
                    options={stopOptions(draft.fromStopId)}
                    className="rounded-br-md"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between py-1">
              <div>
                <div className="text-[15px] font-bold text-ink-900">Passengers</div>
                <div className="text-sm text-ink-500">Up to {FARE.maxTickets} on one booking</div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => setDraft({ count: Math.max(1, draft.count - 1) })} disabled={draft.count <= 1} aria-label="Fewer passengers" className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-100 text-ink-900 hover:bg-ink-200 disabled:opacity-30"><Minus className="h-4 w-4" strokeWidth={2.5} /></button>
                <span className="w-6 text-center text-xl font-display font-bold text-ink-900" aria-live="polite">{draft.count}</span>
                <button onClick={() => setDraft({ count: Math.min(FARE.maxTickets, draft.count + 1) })} disabled={draft.count >= FARE.maxTickets} aria-label="More passengers" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-30"><Plus className="h-4 w-4" strokeWidth={2.5} /></button>
              </div>
            </div>

            {ready ? (
              <div className="rounded-lg bg-ink-50 p-4">
                <div className="flex items-center justify-between text-[15px] text-ink-900">
                  <span>₹{each} × {draft.count} ticket{draft.count > 1 ? "s" : ""}</span>
                  <span>₹{total}</span>
                </div>
                <div className="mt-1 text-sm text-ink-500">{Math.abs(toIndex - fromIndex)} stops · valid for 24 hours after booking</div>
                <div className="mt-3 flex items-end justify-between border-t border-ink-200 pt-3 text-ink-900">
                  <span className="text-base font-bold">Total</span>
                  <span className="text-[28px] font-display font-bold leading-none tabular-nums">₹{total}</span>
                </div>
                <p className="mt-1 text-xs text-ink-500">This is a demo, so no real payment is taken.</p>
                <button onClick={previewOnMap} disabled={previewing} className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-ink-900 underline underline-offset-2">
                  {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapIcon className="h-4 w-4" />} See this trip on the map
                </button>
              </div>
            ) : (
              <p className="rounded-lg bg-ink-50 p-4 text-sm text-ink-500">Choose where you board and where you get off to see the fare.</p>
            )}
          </>
        )}
      </div>
    );
    footer = (
      <button onClick={pay} disabled={paying || (!!user && !ready)} className="btn btn-primary w-full">
        {paying ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : !user ? "Sign in to book" : ready ? `Pay ₹${total}` : "Pay"}
      </button>
    );
  } else {
    body = (
      <div className="space-y-5 p-6">
        {tabs}
        {!user ? (
          <div className="py-8 text-center">
            <p className="text-sm text-ink-600">Sign in to see the tickets you&apos;ve booked.</p>
            <button onClick={() => setAuthOpen(true)} className="btn btn-primary mt-4">Sign in</button>
          </div>
        ) : ticketsLoading && tickets.length === 0 ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-ink-900" /></div>
        ) : ticketsError ? (
          <div className="py-8 text-center">
            <p className="text-sm text-ink-600">{ticketsError}</p>
            <button onClick={() => void loadTickets()} className="btn btn-soft mt-4"><RefreshCw className="h-4 w-4" /> Try again</button>
          </div>
        ) : tickets.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-ink-600">You haven&apos;t booked any tickets yet.</p>
            <button onClick={() => openTickets("book")} className="btn btn-ghost mt-4">Book your first ticket</button>
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-sm font-semibold text-ink-500">Upcoming</h3>
                {active.map((t, i) => <TicketCard key={`${t.time}-${i}`} ticket={t} riderName={riderName} />)}
              </section>
            )}
            {past.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-sm font-semibold text-ink-500">Past</h3>
                {past.map((t, i) => <TicketCard key={`${t.time}-${i}`} ticket={t} riderName={riderName} />)}
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <Modal title="Tickets" onClose={close} footer={footer}>
      {body}
    </Modal>
  );
}
