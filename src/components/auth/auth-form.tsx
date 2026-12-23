"use client";

import * as React from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { cn } from "@/lib/utils";

/** Multicolor Google “G” mark for the OAuth button. */
function GoogleMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface AuthFormProps {
  /** Called after a successful password sign-in (not signup confirmation). */
  onSuccess?: () => void;
  initialMode?: "signin" | "signup";
  /** Notified when the user toggles between sign-in and sign-up. */
  onModeChange?: (mode: "signin" | "signup") => void;
  className?: string;
}

export function AuthForm({
  onSuccess,
  initialMode = "signin",
  onModeChange,
  className,
}: AuthFormProps) {
  const { signInWithPassword, signUpWithPassword, signInWithGoogle, configured } = useAuth();
  const [mode, setMode] = React.useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [info, setInfo] = React.useState<string | null>(null);

  React.useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (next: "signin" | "signup") => {
    setMode(next);
    onModeChange?.(next);
    setError(null);
    setInfo(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const result =
      mode === "signin"
        ? await signInWithPassword(email.trim(), password)
        : await signUpWithPassword(email.trim(), password, displayName.trim() || undefined);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (mode === "signup" && "needsEmailConfirmation" in result && result.needsEmailConfirmation) {
      setInfo("Account created. Check your inbox to confirm your email, then sign in.");
      return;
    }
    onSuccess?.();
  };

  const fieldClass =
    "h-10 rounded-[6px] border-border/60 bg-transparent shadow-none light:border-border";

  const labelClass = "text-[12px] font-medium text-foreground";

  return (
    <div className={cn(className)}>
      <form onSubmit={submit} className="space-y-3.5">
        {mode === "signup" && (
          <div className="space-y-1.5">
            <Label htmlFor="auth-name" className={labelClass}>
              Display name
            </Label>
            <Input
              id="auth-name"
              type="text"
              autoComplete="nickname"
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={!configured || busy}
              className={fieldClass}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="auth-email" className={labelClass}>
            Email
          </Label>
          <Input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!configured || busy}
            className={fieldClass}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="auth-password" className={labelClass}>
            Password
          </Label>
          <Input
            id="auth-password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={!configured || busy}
            className={fieldClass}
          />
          {mode === "signup" && (
            <p className="text-[11px] text-muted-foreground">At least 8 characters.</p>
          )}
        </div>

        {error && <p className="text-[12px] text-danger">{error}</p>}
        {info && <p className="text-[12px] text-success">{info}</p>}

        {!configured && (
          <p className="text-[12px] text-warning">
            Supabase is not configured. Add `NEXT_PUBLIC_SUPABASE_URL` and
            `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local` — see README.
          </p>
        )}

        <Button
          type="submit"
          className="mt-1 h-10 w-full rounded-[6px] shadow-none hover:translate-y-0 hover:scale-100"
          disabled={!configured || busy}
          ripple={false}
        >
          {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>

      <div className="relative my-5 text-center text-[11px] text-muted-foreground">
        <span className="relative z-10 bg-background px-2.5">or</span>
        <span className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-border/60" />
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-10 w-full rounded-[6px] border-border/60 bg-transparent shadow-none hover:translate-y-0 hover:scale-100 hover:bg-wash light:border-border"
        disabled={!configured || busy}
        ripple={false}
        onClick={async () => {
          setError(null);
          const result = await signInWithGoogle();
          if (result.error) setError(result.error);
        }}
      >
        <GoogleMark className="h-4 w-4 shrink-0" />
        Continue with Google
      </Button>

      <p className="mt-5 text-center text-[12px] text-muted-foreground">
        {mode === "signin" ? (
          <>
            No account?{" "}
            <button
              type="button"
              className="font-medium text-foreground transition-colors hover:text-muted"
              onClick={() => switchMode("signup")}
            >
              Sign up
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button
              type="button"
              className="font-medium text-foreground transition-colors hover:text-muted"
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
          </>
        )}
      </p>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">
        By continuing you agree to our{" "}
        <Link
          href="/terms"
          className="underline decoration-border underline-offset-2 transition-colors hover:text-foreground hover:decoration-foreground"
        >
          Terms of Use
        </Link>{" "}
        and{" "}
        <Link
          href="/privacy"
          className="underline decoration-border underline-offset-2 transition-colors hover:text-foreground hover:decoration-foreground"
        >
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
