import { ChevronRight, Footprints, Ticket } from "lucide-react";
import { useMapContext } from "@/context/MapContext";
import { useLiveBus } from "@/context/LiveBusContext";
import { useUI } from "@/context/UIContext";
import { planTrips, TripPlan, walkMinutes } from "@/lib/planner";
import { formatDistance } from "@/lib/format";
import { RouteBadge } from "./RouteBadge";

const clock = (minutesFromNow: number) =>
  new Date(Date.now() + minutesFromNow * 60000).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** Bus options between the two places picked in "Plan a trip". */
export function TripPlans() {
  const { routes, dirFrom, dirTo, closeDirections, selectRoute, setTicketPreview, focusStop, setDirProfile } = useMapContext();
  const { running } = useLiveBus();
  const { openTickets, setDraft } = useUI();
  if (!dirFrom || !dirTo) return null;

  const plans = planTrips(routes, dirFrom.coords, dirTo.coords).slice(0, 3);
  const walkOnly = walkMinutes(dirFrom.coords, dirTo.coords);

  const track = async (plan: TripPlan) => {
    closeDirections();
    await selectRoute(plan.route);
    setTicketPreview({ routeId: plan.route.Route, fromStopId: plan.board.stopId, toStopId: plan.alight.stopId });
    focusStop(plan.board);
  };

  const book = (plan: TripPlan) => {
    openTickets("book", plan.route.Route);
    setDraft({ routeId: plan.route.Route, fromStopId: plan.board.stopId, toStopId: plan.alight.stopId, count: 1 });
  };

  if (plans.length === 0) {
    return (
      <div className="px-6 py-8">
        <p className="text-[15px] font-semibold text-ink-900">No bus goes near both places</p>
        <p className="mt-1 text-sm text-ink-500">There&apos;s no stop within a 20-minute walk of both ends. It&apos;s about {walkOnly} min on foot.</p>
        <div className="mt-4 flex gap-2">
          <button onClick={() => setDirProfile("foot-walking")} className="btn btn-ghost h-10 text-sm">Walking directions</button>
          <button onClick={() => setDirProfile("driving-car")} className="btn btn-ghost h-10 text-sm">Driving directions</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 pb-6 md:px-6">
      {walkOnly <= plans[0].minutes.total && (
        <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-700">
          Walking takes about <span className="font-semibold">{walkOnly} min</span>, as quick as the bus.{" "}
          <button onClick={() => setDirProfile("foot-walking")} className="font-semibold underline underline-offset-2">Walk instead</button>
        </p>
      )}
      {plans.map((plan, index) => (
        <article key={plan.route.Route} className={`rounded-lg p-4 ${index === 0 ? "border-2 border-brand-600" : "border-2 border-ink-200"}`}>
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <span className="text-[28px] font-display font-bold text-ink-900">{plan.minutes.total} min</span>
              {index === 0 && plans.length > 1 && <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">Fastest</span>}
            </div>
            <span className="text-lg font-display font-bold text-ink-900">₹{plan.fare}</span>
          </div>
          <p className="text-sm text-ink-500">Arrive about {clock(plan.minutes.total)}</p>

          {/* At-a-glance legs */}
          <div className="mt-3 flex items-center gap-1.5 text-sm text-ink-700">
            {plan.minutes.walkTo > 0 && <><span className="flex items-center gap-1"><Footprints className="h-4 w-4" />{plan.minutes.walkTo}</span><ChevronRight className="h-3.5 w-3.5 text-ink-300" /></>}
            <RouteBadge id={plan.route.Route} size="xs" />
            {running[plan.route.Route] && <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Live</span>}
            {plan.minutes.walkFrom > 0 && <><ChevronRight className="h-3.5 w-3.5 text-ink-300" /><span className="flex items-center gap-1"><Footprints className="h-4 w-4" />{plan.minutes.walkFrom}</span></>}
          </div>

          <ol className="mt-4 space-y-3 border-l-2 border-ink-200 pl-4 text-sm">
            <li>
              {plan.minutes.walkTo > 0 ? (
                <><span className="text-ink-900">Walk {formatDistance(plan.walkToM)} to <span className="font-semibold">{plan.board.name}</span></span><span className="block text-ink-500">{plan.minutes.walkTo} min</span></>
              ) : (
                <span className="text-ink-900">Board at <span className="font-semibold">{plan.board.name}</span></span>
              )}
            </li>
            <li>
              <span className="text-ink-900">Take <span className="font-semibold">{plan.route.Route}</span> towards {plan.towards}</span>
              <span className="block text-ink-500">{plan.stops} stop{plan.stops > 1 ? "s" : ""} · {plan.minutes.ride} min</span>
            </li>
            <li>
              <span className="text-ink-900">Get off at <span className="font-semibold">{plan.alight.name}</span>{plan.minutes.walkFrom > 0 && <>, walk {formatDistance(plan.walkFromM)}</>}</span>
              {plan.minutes.walkFrom > 0 ? <span className="block text-ink-500">{plan.minutes.walkFrom} min</span> : <span className="block text-ink-500">You&apos;re there</span>}
            </li>
          </ol>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => void track(plan)} className="btn btn-ghost h-10 text-sm">Track this bus</button>
            <button onClick={() => book(plan)} className="btn btn-primary h-10 text-sm"><Ticket className="h-4 w-4" /> Book ₹{plan.fare}</button>
          </div>
        </article>
      ))}
      <p className="px-1 text-xs text-ink-400">Times are estimates from walking pace and city traffic.</p>
    </div>
  );
}
