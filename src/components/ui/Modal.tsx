import { useEffect } from "react";
import { X } from "lucide-react";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Extra content pinned under the scrolling body. */
  footer?: React.ReactNode;
  size?: "sm" | "md";
}

/** Centered dialog on wide screens, bottom sheet on phones. */
export function Modal({ title, onClose, children, footer, size = "md" }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-ink-900/35 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`sheet-up sm:pop-in flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-modal sm:rounded-xl ${size === "sm" ? "sm:max-w-sm" : "sm:max-w-lg"}`}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 px-6 pb-2 pt-5">
          <h2 className="truncate text-[22px] font-display font-bold text-ink-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink-100 text-ink-900 transition-colors hover:bg-ink-200">
            <X className="h-4.5 w-4.5" strokeWidth={2.5} />
          </button>
        </header>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <footer className="shrink-0 border-t border-ink-100 px-6 py-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</footer>}
      </div>
    </div>
  );
}
