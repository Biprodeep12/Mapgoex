import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface DropdownOption {
  value: string;
  label: string;
  /** Second line under the label. */
  detail?: string;
  /** Shown before the label (a route plate, a number). */
  lead?: React.ReactNode;
  disabled?: boolean;
}

interface DropdownProps {
  label: string;
  value: string;
  placeholder: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

interface Place {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const GAP = 6;
const MAX_HEIGHT = 300;

/**
 * A field-style picker: the label and the chosen value sit in the field, and the
 * choices open in a floating list. The list is drawn in a portal so scrolling
 * dialogs never clip it, and it opens upwards when there is no room below.
 */
export function Dropdown({ label, value, placeholder, options, onChange, disabled, className = "" }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<Place | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const chosen = options.find((o) => o.value === value);

  const measure = useCallback(() => {
    const box = buttonRef.current?.closest("[data-dropdown-anchor]") ?? buttonRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - GAP - 12;
    const above = r.top - GAP - 12;
    const width = Math.max(r.width, 240);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    if (below >= Math.min(MAX_HEIGHT, 180) || below >= above) {
      setPlace({ left, width, top: r.bottom + GAP, maxHeight: Math.min(MAX_HEIGHT, below) });
    } else {
      setPlace({ left, width, bottom: window.innerHeight - r.top + GAP, maxHeight: Math.min(MAX_HEIGHT, above) });
    }
  }, []);

  const close = useCallback((focusButton = true) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }, []);

  const openList = () => {
    if (disabled) return;
    const current = options.findIndex((o) => o.value === value);
    setActive(current >= 0 ? current : options.findIndex((o) => !o.disabled));
    measure();
    setOpen(true);
  };

  // Keep the list attached to the field while the page moves; close on outside clicks.
  useLayoutEffect(() => {
    if (!open) return;
    const onMove = () => measure();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!listRef.current?.contains(t) && !buttonRef.current?.contains(t)) close(false);
    };
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, measure, close]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const step = (from: number, dir: 1 | -1) => {
    let i = from;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i].disabled) return i;
    }
    return from;
  };

  const choose = (option: DropdownOption) => {
    if (option.disabled) return;
    onChange(option.value);
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "Escape") {
      // Close only the list, not the dialog around it.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => step(a < 0 ? -1 : a, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => step(a < 0 ? options.length : a, -1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (active >= 0) choose(options[active]);
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className={`group flex w-full min-w-0 items-center gap-2 px-4 py-2.5 text-left outline-none transition-colors hover:bg-ink-50 focus-visible:bg-brand-50/60 disabled:cursor-not-allowed disabled:opacity-50 ${open ? "bg-brand-50/60" : ""} ${className}`}
      >
        <span className="min-w-0 flex-1">
          <span className={`block text-xs font-semibold ${open ? "text-brand-700" : "text-ink-500"}`}>{label}</span>
          <span className={`block truncate text-[15px] ${chosen ? "font-semibold text-ink-900" : "text-ink-400"}`}>{chosen ? chosen.label : placeholder}</span>
        </span>
        <ChevronDown className={`h-4.5 w-4.5 shrink-0 text-ink-500 transition-transform ${open ? "rotate-180 text-brand-700" : ""}`} />
      </button>

      {open && place &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label}
            className="pop-in scroll-thin fixed z-[200] overflow-y-auto rounded-xl border border-ink-200 bg-white p-1.5 shadow-[0_12px_32px_rgb(0_0_0/0.16)]"
            style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }}
          >
            {options.map((option, i) => {
              const selected = option.value === value;
              return (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={option.disabled || undefined}
                  data-index={i}
                  onPointerEnter={() => !option.disabled && setActive(i)}
                  onClick={() => choose(option)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] ${
                    option.disabled ? "cursor-not-allowed text-ink-300" : i === active ? "bg-ink-100 text-ink-900" : "text-ink-800"
                  }`}
                >
                  {option.lead}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${selected ? "font-semibold" : ""}`}>{option.label}</span>
                    {option.detail && <span className="block truncate text-xs text-ink-500">{option.detail}</span>}
                  </span>
                  {selected && <Check className="h-4.5 w-4.5 shrink-0 text-brand-600" strokeWidth={2.5} />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
