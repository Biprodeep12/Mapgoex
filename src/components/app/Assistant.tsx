import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { ArrowUp, ChevronRight, MessagesSquare, X } from "lucide-react";
import { useMapContext } from "@/context/MapContext";
import { useUI } from "@/context/UIContext";
import { api } from "@/lib/api";
import { RouteBadge } from "./RouteBadge";

interface Message {
  role: "user" | "assistant";
  content: string;
  routeId?: string | null;
  failed?: boolean;
}

const GREETING: Message = { role: "assistant", content: "Hi, I'm Geox. Ask me which bus to take, what a trip costs, or how the app works." };

export function Assistant() {
  const { assistantOpen, setAssistantOpen } = useUI();
  const { routes, selectRoute, routeLoading } = useMapContext();
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  useEffect(() => {
    if (assistantOpen && window.innerWidth >= 768) inputRef.current?.focus();
  }, [assistantOpen]);

  if (!assistantOpen) return null;

  const first = routes[0];
  const suggestions = [
    first ? `Where does route ${first.Route} go?` : "Which bus routes are there?",
    first ? `Which bus goes to ${first.busStops[Math.floor(first.busStops.length / 2)]?.name}?` : "How do I track a bus?",
    "How much is a ticket?",
  ];

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;
    const history = [...messages.filter((m) => !m.failed && m !== GREETING), { role: "user" as const, content: question }];
    setMessages((list) => [...list, { role: "user", content: question }]);
    setInput("");
    setLoading(true);
    try {
      const data = await api<{ reply: string; routeId?: string | null }>("/api/ai", { method: "POST", body: { messages: history.map(({ role, content }) => ({ role, content })) } });
      setMessages((list) => [...list, { role: "assistant", content: data.reply, routeId: data.routeId }]);
    } catch (error) {
      setMessages((list) => [...list, { role: "assistant", content: (error as Error).message, failed: true }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside
      aria-label="Geox assistant"
      className="sheet-up md:pop-in fixed inset-0 z-40 flex flex-col bg-white md:inset-auto md:bottom-6 md:right-6 md:h-[min(620px,calc(100dvh-8rem))] md:w-[400px] md:overflow-hidden md:rounded-xl md:border-0 md:shadow-[0_8px_28px_rgb(0_0_0/0.2)]"
    >
      <header className="flex h-[72px] shrink-0 items-center gap-3 bg-brand-600 pl-5 pr-3 text-white">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/20 text-white"><MessagesSquare className="h-5 w-5" /></span>
        <div className="flex-1">
          <div className="text-lg font-display font-bold leading-tight">Geox</div>
          <div className="text-xs text-white/75">Your bus assistant</div>
        </div>
        <button onClick={() => setAssistantOpen(false)} aria-label="Close assistant" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"><X className="h-4.5 w-4.5" strokeWidth={2.5} /></button>
      </header>

      <div className="scroll-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.map((message, i) => {
          const route = message.routeId ? routes.find((r) => r.Route === message.routeId) : null;
          return message.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-lg rounded-br-md bg-brand-600 px-4 py-2.5 text-[15px] text-white">{message.content}</div>
            </div>
          ) : (
            <div key={i} className="max-w-[92%] space-y-2">
              <div className={`prose-chat rounded-lg rounded-bl-md px-4 py-2.5 text-[15px] leading-relaxed ${message.failed ? "bg-red-50 text-red-700" : "bg-ink-100 text-ink-800"}`}>
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
              {route && (
                <button
                  onClick={() => { void selectRoute(route); if (window.innerWidth < 768) setAssistantOpen(false); }}
                  disabled={!!routeLoading}
                  className="flex w-full items-center gap-3 rounded-lg border-2 border-ink-200 bg-white p-3 text-left transition-shadow hover:shadow-card"
                >
                  <RouteBadge id={route.Route} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink-900">{route.startPoint.name} → {route.endPoint.name}</span>
                    <span className="block text-xs text-ink-500">{route.busStops.length} stops · Show on the map</span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-ink-300" />
                </button>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex w-fit items-center gap-1 rounded-lg rounded-bl-md bg-ink-100 px-4 py-3.5" aria-label="Geox is typing">
            {[0, 150, 300].map((delay) => <span key={delay} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400" style={{ animationDelay: `${delay}ms` }} />)}
          </div>
        )}

        {messages.length === 1 && !loading && (
          <div className="flex flex-col items-start gap-2 pt-1">
            {suggestions.map((s) => (
              <button key={s} onClick={() => void send(s)} className="rounded-full border-2 border-ink-200 bg-white px-4 py-2 text-left text-sm font-bold text-ink-900 hover:border-ink-900">{s}</button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); void send(input); }}
        className="flex shrink-0 items-center gap-2 border-t border-ink-200 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder="Ask about routes, stops or fares" aria-label="Message Geox" className="field rounded-full px-5" />
        <button type="submit" disabled={loading || !input.trim()} aria-label="Send" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 disabled:opacity-30">
          <ArrowUp className="h-5 w-5" />
        </button>
      </form>
    </aside>
  );
}
