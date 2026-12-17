/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { Loader2 } from "lucide-react";
import { auth } from "@/firebase/firebase";
import { useUI } from "@/context/UIContext";
import { Modal } from "@/components/ui/Modal";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "That email and password don't match. Check them and try again.",
  "auth/wrong-password": "That email and password don't match. Check them and try again.",
  "auth/user-not-found": "There's no account with that email yet. Create one instead.",
  "auth/email-already-in-use": "An account with that email already exists. Sign in instead.",
  "auth/weak-password": "Choose a password with at least 6 characters.",
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "You seem to be offline. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/unauthorized-domain": "Google sign-in isn't enabled for this web address yet. Use email and password instead.",
};

function explain(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
  return MESSAGES[code] ?? "Couldn't sign you in. Please try again.";
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

export function AuthModal() {
  const { authOpen, setAuthOpen, toast } = useUI();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "email" | "google">("");

  if (!authOpen) return null;

  const finish = (welcomeName?: string | null) => {
    setPassword("");
    setName("");
    setError("");
    // Next time the box opens (after signing out), it starts on sign-in again.
    setMode("signin");
    setAuthOpen(false);
    toast(welcomeName ? `Welcome, ${welcomeName.split(" ")[0]}!` : "You're signed in.", "success");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy("email");
    try {
      if (mode === "register") {
        const created = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(created.user, { displayName: name.trim() });
        finish(name.trim());
      } else {
        const signed = await signInWithEmailAndPassword(auth, email.trim(), password);
        finish(signed.user.displayName);
      }
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy("");
    }
  };

  const google = async () => {
    setError("");
    setBusy("google");
    try {
      const signed = await signInWithPopup(auth, new GoogleAuthProvider());
      finish(signed.user.displayName);
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy("");
    }
  };

  return (
    <Modal title="Log in or sign up" onClose={() => setAuthOpen(false)} size="sm">
      <div className="px-6 pb-6 pt-2">
        <img src="/logo.svg" alt="" className="mb-3 h-12 w-12 rounded-lg" />
        <h3 className="text-[26px] font-display font-bold leading-tight text-ink-900">{mode === "signin" ? "Log in to MapGeox" : "Create your account"}</h3>
        <p className="mt-1 text-sm text-ink-500">Book tickets, keep them in one place and review the routes you ride.</p>

        <form onSubmit={submit} className="mt-5">
          <div className="overflow-hidden rounded-lg border-2 border-ink-200 focus-within:border-brand-600 [&>input]:h-14 [&>input]:w-full [&>input]:px-4 [&>input]:text-[15px] [&>input]:text-ink-900 [&>input]:outline-none [&>input:focus]:bg-ink-50 [&>input]:placeholder:text-ink-500">
            {mode === "register" && (
              <input type="text" required autoComplete="name" placeholder="Your name" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} className="focus-bare border-b-2 border-ink-200" />
            )}
            <input type="email" required autoComplete="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="focus-bare border-b-2 border-ink-200" />
            <input type="password" required minLength={6} autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="focus-bare" />
          </div>
          {mode === "register" && <p className="mt-2 text-xs text-ink-500">At least 6 characters.</p>}
          {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={!!busy} className="btn btn-primary mt-4 w-full">
            {busy === "email" ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : mode === "signin" ? "Log in" : "Sign up"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-ink-500"><span className="h-px flex-1 bg-ink-200" />or<span className="h-px flex-1 bg-ink-200" /></div>

        <button onClick={google} disabled={!!busy} className="btn relative w-full border-2 border-ink-200 bg-white text-ink-900 hover:border-ink-900">
          <span className="absolute left-5">{busy === "google" ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <GoogleMark />}</span>
          Continue with Google
        </button>

        <p className="mt-5 text-center text-sm text-ink-500">
          {mode === "signin" ? "New here?" : "Already have an account?"}{" "}
          <button onClick={() => { setMode(mode === "signin" ? "register" : "signin"); setError(""); }} className="font-semibold text-ink-900 underline underline-offset-2">
            {mode === "signin" ? "Create an account" : "Log in"}
          </button>
        </p>
      </div>
    </Modal>
  );
}
