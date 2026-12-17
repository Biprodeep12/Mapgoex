import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

type ToastKind = "info" | "success" | "error";
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}

export interface TicketDraft {
  routeId: string;
  fromStopId: string;
  toStopId: string;
  count: number;
}

type TicketsTab = "book" | "mine";

interface UIContextType {
  toast: (text: string, kind?: ToastKind) => void;

  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  languageOpen: boolean;
  setLanguageOpen: (open: boolean) => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;

  ticketsTab: TicketsTab | null;
  openTickets: (tab: TicketsTab, routeId?: string) => void;
  closeTickets: () => void;
  draft: TicketDraft;
  setDraft: (patch: Partial<TicketDraft>) => void;
  resetDraft: () => void;
}

const EMPTY_DRAFT: TicketDraft = { routeId: "", fromStopId: "", toStopId: "", count: 1 };
const UIContext = createContext<UIContextType | undefined>(undefined);

const TOAST_STYLE: Record<ToastKind, { icon: typeof Info; tone: string }> = {
  info: { icon: Info, tone: "text-brand-600" },
  success: { icon: CircleCheck, tone: "text-emerald-600" },
  error: { icon: CircleAlert, tone: "text-red-600" },
};

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [ticketsTab, setTicketsTab] = useState<TicketsTab | null>(null);
  const [draft, setDraftState] = useState<TicketDraft>(EMPTY_DRAFT);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    (text: string, kind: ToastKind = "info") => {
      const id = nextId.current++;
      setToasts((list) => [...list.filter((t) => t.text !== text).slice(-2), { id, kind, text }]);
      setTimeout(() => dismiss(id), kind === "error" ? 6000 : 3500);
    },
    [dismiss],
  );

  const setDraft = useCallback((patch: Partial<TicketDraft>) => setDraftState((d) => ({ ...d, ...patch })), []);
  const resetDraft = useCallback(() => setDraftState((d) => ({ ...EMPTY_DRAFT, routeId: d.routeId })), []);

  const openTickets = useCallback((tab: TicketsTab, routeId?: string) => {
    if (routeId) {
      setDraftState((d) => (d.routeId === routeId ? d : { ...EMPTY_DRAFT, routeId }));
    }
    setTicketsTab(tab);
  }, []);
  const closeTickets = useCallback(() => setTicketsTab(null), []);

  const value = useMemo(
    () => ({
      toast,
      authOpen,
      setAuthOpen,
      languageOpen,
      setLanguageOpen,
      assistantOpen,
      setAssistantOpen,
      ticketsTab,
      openTickets,
      closeTickets,
      draft,
      setDraft,
      resetDraft,
    }),
    [toast, authOpen, languageOpen, assistantOpen, ticketsTab, openTickets, closeTickets, draft, setDraft, resetDraft],
  );

  return (
    <UIContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-[84px] z-[100] md:top-24 flex flex-col items-center gap-2 px-3" aria-live="polite">
        {toasts.map((t) => {
          const { icon: Icon, tone } = TOAST_STYLE[t.kind];
          return (
            <div key={t.id} role="status" className="toast-in pointer-events-auto flex max-w-md items-start gap-2.5 rounded-lg bg-white py-3 pl-4 pr-2.5 text-sm font-semibold text-ink-900 shadow-[0_8px_24px_rgb(0_0_0/0.16)] ring-1 ring-ink-100">
              <Icon className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${tone}`} />
              <span className="flex-1 leading-snug">{t.text}</span>
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="rounded-full p-0.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used within UIProvider");
  return ctx;
}
