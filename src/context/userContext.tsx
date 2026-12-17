import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "@/firebase/firebase";
import { api } from "@/lib/api";
import type { TicketItem } from "@/types/bus";

interface AuthContextType {
  user: User | null;
  /** False until Firebase has told us whether someone is signed in. */
  authReady: boolean;
  tickets: TicketItem[];
  ticketsLoading: boolean;
  ticketsError: string;
  loadTickets: () => Promise<void>;
  addTicket: (ticket: TicketItem) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState("");

  const loadTickets = useCallback(async () => {
    if (!auth.currentUser) return;
    setTicketsLoading(true);
    setTicketsError("");
    try {
      setTickets(await api<TicketItem[]>("/api/tickets", { authed: true }));
    } catch (error) {
      setTicketsError((error as Error).message);
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  const addTicket = useCallback((ticket: TicketItem) => setTickets((list) => [ticket, ...list]), []);

  useEffect(() => {
    return onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
      setTickets([]);
      setTicketsError("");
      if (current) void loadTickets();
    });
  }, [loadTickets]);

  const value = useMemo(
    () => ({ user, authReady, tickets, ticketsLoading, ticketsError, loadTickets, addTicket }),
    [user, authReady, tickets, ticketsLoading, ticketsError, loadTickets, addTicket],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
