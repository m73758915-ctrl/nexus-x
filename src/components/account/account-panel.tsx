"use client";

import { useState } from "react";
import { Check, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { useAccount, type AccountErrorKey } from "@/lib/account/auth-provider";
import { cn } from "@/lib/utils/cn";

type Mode = "signin" | "signup" | "reset";

/**
 * The account page: three forms and one state.
 *
 * It says what actually happened — signed up, signed in, which way the first
 * sync went, whether the last change reached the account — because "saved" is
 * the one thing a person cannot check without opening a database console.
 */
export function AccountPanel() {
  const { t } = useI18n();
  const A = t.account;
  const { configured, ready, user, busy, error, outcome, save, signUp, signIn, resetPassword, signOutUser } =
    useAccount();

  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [askingOut, setAskingOut] = useState(false);

  const errors: Record<AccountErrorKey, string> = {
    emailInUse: A.errEmailInUse,
    weakPassword: A.errWeakPassword,
    invalidEmail: A.errInvalidEmail,
    credentials: A.errCredentials,
    tooMany: A.errTooMany,
    network: A.errNetwork,
    generic: A.errGeneric,
  };

  if (!configured) {
    return (
      <div className="nx-glass rounded-3xl p-6 sm:p-8">
        <h1 className="nx-h2">{A.setupTitle}</h1>
        <p className="nx-sm mt-3 leading-relaxed text-muted">{A.setupBody}</p>
        <p className="nx-xs mt-4 rounded-xl border border-line bg-main/[0.03] p-3 leading-relaxed text-soft">
          {A.localNote}
        </p>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="nx-glass flex items-center gap-3 rounded-3xl p-6 sm:p-8">
        <Loader2 className="size-4 animate-spin text-accent" />
        <p className="nx-sm text-muted">{A.checking}</p>
      </div>
    );
  }

  if (user) {
    const outcomeLine =
      outcome === "created"
        ? A.outcomeCreated
        : outcome === "pulled"
          ? A.outcomePulled
          : outcome === "pushed"
            ? A.outcomePushed
            : outcome === "unchanged"
              ? A.outcomeUnchanged
              : outcome === "failed"
                ? A.outcomeFailed
                : null;

    return (
      <div className="nx-glass rounded-3xl p-6 sm:p-8">
        <p className="nx-label text-soft">{A.signedInAs}</p>
        <h1 className="nx-h2 mt-1 break-all">{user.email}</h1>
        {user.name ? <p className="nx-sm mt-1 text-muted">{user.name}</p> : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px]",
              save === "failed" ? "border-danger/40 text-danger" : "border-line text-soft",
            )}
          >
            {save === "saving" ? (
              <Loader2 className="size-3 animate-spin" />
            ) : save === "failed" ? null : (
              <Check className="size-3" strokeWidth={2.5} />
            )}
            {save === "saving" ? A.saving : save === "failed" ? A.saveFailed : A.saved}
          </span>
        </div>

        {outcomeLine ? <p className="nx-sm mt-4 leading-relaxed text-muted">{outcomeLine}</p> : null}

        <p className="nx-xs mt-4 flex items-start gap-2 leading-relaxed text-soft">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-accent" strokeWidth={1.75} />
          <span>{A.privacy}</span>
        </p>
        <p className="nx-xs mt-2 leading-relaxed text-soft">{A.libraryNote}</p>

        <div className="mt-6 border-t border-line pt-4">
          {askingOut ? (
            <>
              <p className="nx-sm text-main">{A.signOutAsk}</p>
              <p className="nx-xs mt-1.5 leading-relaxed text-soft">{A.signOutNote}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  disabled={busy}
                  className="nx-primary rounded-lg px-4 py-2 text-[13px] font-semibold"
                >
                  {A.signOutYes}
                </button>
                <button
                  type="button"
                  onClick={() => setAskingOut(false)}
                  className="nx-ghost rounded-lg px-4 py-2 text-[13px]"
                >
                  {A.cancel}
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAskingOut(true)}
              className="nx-ghost inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[13px]"
            >
              <LogOut className="size-3.5" strokeWidth={1.75} />
              {A.signOut}
            </button>
          )}
        </div>
      </div>
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (mode === "signup") {
      const ok = await signUp(email, password, name);
      if (ok) setPassword("");
      return;
    }
    if (mode === "reset") {
      const ok = await resetPassword(email);
      setResetSent(ok);
      return;
    }
    await signIn(email, password);
  };

  const title = mode === "signup" ? A.signUpTitle : mode === "reset" ? A.resetTitle : A.signInTitle;

  return (
    <div className="nx-glass rounded-3xl p-6 sm:p-8">
      <h1 className="nx-h2">{title}</h1>
      <p className="nx-sm mt-2 leading-relaxed text-muted">{A.sub}</p>

      <form onSubmit={submit} className="mt-5 flex flex-col gap-3">
        {mode === "signup" ? (
          <label className="flex flex-col gap-1.5">
            <span className="nx-label text-soft">{A.name}</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              placeholder={A.namePlaceholder}
              className="nx-input"
            />
          </label>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className="nx-label text-soft">{A.email}</span>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            dir="ltr"
            className="nx-input"
          />
        </label>

        {mode !== "reset" ? (
          <label className="flex flex-col gap-1.5">
            <span className="nx-label text-soft">{A.password}</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              dir="ltr"
              className="nx-input"
            />
            <span className="nx-xs text-soft">{A.passwordRule}</span>
          </label>
        ) : null}

        {error ? (
          <p className="nx-xs rounded-lg border border-danger/40 px-3 py-2 leading-relaxed text-danger">
            {errors[error]}
          </p>
        ) : null}

        {mode === "reset" && resetSent ? (
          <p className="nx-xs rounded-lg border border-line px-3 py-2 leading-relaxed text-soft">{A.resetSent}</p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="nx-primary mt-1 inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-[14px] font-semibold"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {mode === "signup" ? A.signUp : mode === "reset" ? A.reset : A.signIn}
        </button>
      </form>

      <div className="mt-4 flex flex-col gap-1.5 border-t border-line pt-4">
        {mode === "signin" ? (
          <>
            <button type="button" onClick={() => setMode("signup")} className="text-start text-[13px] text-accent">
              {A.toSignUp}
            </button>
            <button type="button" onClick={() => setMode("reset")} className="text-start text-[13px] text-soft">
              {A.forgot}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setMode("signin")} className="text-start text-[13px] text-accent">
            {A.toSignIn}
          </button>
        )}
      </div>

      <p className="nx-xs mt-4 leading-relaxed text-soft">{A.localNote}</p>
    </div>
  );
}
