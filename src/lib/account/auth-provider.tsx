"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { firebaseAuth, firebaseConfigured } from "./firebase";
import {
  clearLocal,
  pushNow,
  setWriteListener,
  syncOnSignIn,
  watchLocalWrites,
  type SyncOutcome,
} from "./sync";

/**
 * The account, in one place.
 *
 * Three things matter here and nothing else: who is signed in, whether their
 * work on this device has reached their account, and what to say when Firebase
 * says no. The stores themselves are untouched — see `sync.ts` for why.
 */
export type AccountErrorKey =
  | "emailInUse"
  | "weakPassword"
  | "invalidEmail"
  | "credentials"
  | "tooMany"
  | "network"
  | "generic";

export interface AccountUser {
  uid: string;
  email: string;
  name: string;
}

export type SaveState = "idle" | "saving" | "saved" | "failed";

interface AccountValue {
  configured: boolean;
  ready: boolean;
  user: AccountUser | null;
  busy: boolean;
  error: AccountErrorKey | null;
  outcome: SyncOutcome | null;
  save: SaveState;
  signUp: (email: string, password: string, name: string) => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  clearError: () => void;
}

const AccountContext = createContext<AccountValue | null>(null);

/** Firebase error codes, said plainly. */
function errorKey(code: string): AccountErrorKey {
  switch (code) {
    case "auth/email-already-in-use":
      return "emailInUse";
    case "auth/weak-password":
      return "weakPassword";
    case "auth/invalid-email":
      return "invalidEmail";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "credentials";
    case "auth/too-many-requests":
      return "tooMany";
    case "auth/network-request-failed":
      return "network";
    default:
      return "generic";
  }
}

const codeOf = (error: unknown): string =>
  typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [ready, setReady] = useState(!firebaseConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountErrorKey | null>(null);
  const [outcome, setOutcome] = useState<SyncOutcome | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = useRef<{ uid: string; email: string } | null>(null);

  // One write a couple of seconds after the last change, not one per change.
  useEffect(() => {
    if (!firebaseConfigured) return;
    watchLocalWrites();
    setWriteListener(() => {
      if (!current.current) return;
      setSave("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const who = current.current;
        if (!who) return;
        const ok = await pushNow(who.uid, who.email);
        setSave(ok ? "saved" : "failed");
      }, 1800);
    });
    return () => {
      setWriteListener(null);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) return;
    const auth = firebaseAuth();
    return onAuthStateChanged(auth, async (next) => {
      if (!next) {
        current.current = null;
        setUser(null);
        setOutcome(null);
        setSave("idle");
        setReady(true);
        return;
      }
      const who = { uid: next.uid, email: next.email ?? "" };
      current.current = who;
      setUser({ uid: next.uid, email: next.email ?? "", name: next.displayName ?? "" });
      const result = await syncOnSignIn(who.uid, who.email);
      setOutcome(result);
      setSave(result === "failed" ? "failed" : "saved");
      setReady(true);
    });
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    if (!firebaseConfigured) return false;
    setBusy(true);
    setError(null);
    try {
      const result = await createUserWithEmailAndPassword(firebaseAuth(), email.trim(), password);
      const trimmed = name.trim();
      if (trimmed) await updateProfile(result.user, { displayName: trimmed });
      return true;
    } catch (caught) {
      setError(errorKey(codeOf(caught)));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!firebaseConfigured) return false;
    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
      return true;
    } catch (caught) {
      setError(errorKey(codeOf(caught)));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!firebaseConfigured) return false;
    setBusy(true);
    setError(null);
    try {
      await sendPasswordResetEmail(firebaseAuth(), email.trim());
      return true;
    } catch (caught) {
      setError(errorKey(codeOf(caught)));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  /**
   * Signing out hands the device back. The work is pushed first, then the
   * person's keys leave this browser, so the next visitor does not inherit
   * someone else's tasks and cards.
   */
  const signOutUser = useCallback(async () => {
    const who = current.current;
    setBusy(true);
    try {
      if (who) await pushNow(who.uid, who.email);
      await signOut(firebaseAuth());
    } catch {
      setError("generic");
    } finally {
      current.current = null;
      clearLocal();
      setUser(null);
      setOutcome(null);
      setSave("idle");
      setBusy(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AccountValue>(
    () => ({
      configured: firebaseConfigured,
      ready,
      user,
      busy,
      error,
      outcome,
      save,
      signUp,
      signIn,
      resetPassword,
      signOutUser,
      clearError,
    }),
    [ready, user, busy, error, outcome, save, signUp, signIn, resetPassword, signOutUser, clearError],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountValue {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount must be used inside AccountProvider");
  return value;
}
