import { useState } from "react";
import { CircleUserRound, Navigation, Search, MessagesSquare, Ticket } from "lucide-react";
import { useAuth } from "@/context/userContext";
import { useMapContext } from "@/context/MapContext";
import { useUI } from "@/context/UIContext";
import { Modal } from "@/components/ui/Modal";
import { AccountMenu } from "./AccountMenu";

/** Phone navigation along the bottom edge. */
export function TabBar() {
  const { user } = useAuth();
  const { dirOpen, openDirections, closeDirections, clearRoute, userLocation } = useMapContext();
  const { assistantOpen, setAssistantOpen, ticketsTab, openTickets, setAuthOpen } = useUI();
  const [profileOpen, setProfileOpen] = useState(false);

  const active = assistantOpen ? "geox" : ticketsTab ? "tickets" : profileOpen ? "profile" : dirOpen ? "directions" : "explore";

  const tabs = [
    { id: "explore", label: "Explore", icon: Search, onClick: () => { setAssistantOpen(false); if (dirOpen) closeDirections(); clearRoute(); } },
    { id: "directions", label: "Plan trip", icon: Navigation, onClick: () => { setAssistantOpen(false); openDirections(userLocation ? { from: { label: "Your location", coords: userLocation } } : undefined); } },
    { id: "tickets", label: "Tickets", icon: Ticket, onClick: () => (user ? openTickets("mine") : openTickets("book")) },
    { id: "geox", label: "Geox", icon: MessagesSquare, onClick: () => setAssistantOpen(!assistantOpen) },
    { id: "profile", label: user ? "Profile" : "Log in", icon: CircleUserRound, onClick: () => (user ? setProfileOpen(true) : setAuthOpen(true)) },
  ] as const;

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t border-ink-100 bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
        {tabs.map(({ id, label, icon: Icon, onClick }) => (
          <button key={id} onClick={onClick} aria-current={active === id ? "page" : undefined} className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${active === id ? "font-display font-bold text-ink-900" : "font-semibold text-ink-500"}`}>
            <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${active === id ? "bg-brand-600 text-white" : ""}`}>
              <Icon className="h-5 w-5" strokeWidth={active === id ? 2.5 : 1.8} />
            </span>
            {label}
          </button>
        ))}
      </nav>
      {profileOpen && (
        <Modal title="Profile" onClose={() => setProfileOpen(false)} size="sm">
          <AccountMenu onDone={() => setProfileOpen(false)} />
        </Modal>
      )}
    </>
  );
}
