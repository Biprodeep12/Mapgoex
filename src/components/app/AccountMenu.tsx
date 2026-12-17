import Link from "next/link";
import { signOut } from "firebase/auth";
import { auth } from "@/firebase/firebase";
import { useAuth } from "@/context/userContext";
import { useUI } from "@/context/UIContext";
import { Avatar } from "./Avatar";

/** The account menu's items, shared by the header dropdown and the phone's Profile sheet. */
export function AccountMenu({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const { setAuthOpen, setLanguageOpen, setAssistantOpen, openTickets, toast } = useUI();

  const go = (fn: () => void) => () => {
    onDone();
    fn();
  };
  const item = "block w-full px-4 py-3 text-left text-sm text-ink-800 hover:bg-ink-50";

  return (
    <div className="py-2" role="menu">
      {user ? (
        <div className="flex items-center gap-3 px-4 pb-3 pt-1">
          <Avatar name={user.displayName || user.email} src={user.photoURL} size={40} />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-ink-900">{user.displayName || "Rider"}</div>
            <div className="truncate text-xs text-ink-500">{user.email}</div>
          </div>
        </div>
      ) : (
        <>
          <button role="menuitem" onClick={go(() => setAuthOpen(true))} className={`${item} font-semibold text-ink-900`}>Sign up</button>
          <button role="menuitem" onClick={go(() => setAuthOpen(true))} className={item}>Log in</button>
        </>
      )}
      <div className="my-2 h-px bg-ink-200" />
      <button role="menuitem" onClick={go(() => (user ? openTickets("mine") : setAuthOpen(true)))} className={item}>My tickets</button>
      <button role="menuitem" onClick={go(() => setAssistantOpen(true))} className={item}>Ask Geox</button>
      <button role="menuitem" onClick={go(() => setLanguageOpen(true))} className={item}>Language</button>
      <div className="my-2 h-px bg-ink-200" />
      <Link role="menuitem" href="/Info" onClick={onDone} className={item}>About MapGeox</Link>
      <Link role="menuitem" href="/busAdmin" onClick={onDone} className={item}>Fleet control</Link>
      {user && (
        <button
          role="menuitem"
          onClick={go(async () => {
            await signOut(auth);
            toast("You're signed out.");
          })}
          className={item}
        >
          Log out
        </button>
      )}
    </div>
  );
}
