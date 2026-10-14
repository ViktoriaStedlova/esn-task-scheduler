"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  // New-style link: works on any device/browser, and mail scanners that merely open
  // the URL can't use it up because it is only redeemed by this page's script.
  const tokenHash = searchParams.get("token_hash");

  const [stage, setStage] = useState<"request" | "verifying" | "update" | "error">(
    code || tokenHash ? "verifying" : "request"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "sent" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const supabase = createClient();

    // Older links put the tokens in the URL hash; the client picks them up on its own
    // and announces them as a recovery session.
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setStage("update");
    });

    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const hashError = hashParams.get("error_description") ?? hashParams.get("error");
    if (hashError) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the link's error
      setErrorMessage(hashError.replace(/\+/g, " "));
      setStage("error");
    } else if (tokenHash) {
      supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash }).then(({ error }) => {
        if (error) {
          setErrorMessage(error.message);
          setStage("error");
        } else {
          setStage("update");
        }
      });
    } else if (code) {
      supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
        if (error) {
          setErrorMessage(
            `${error.message}. Open the link in the same browser you asked for it in, or request a new one.`
          );
          setStage("error");
        } else {
          setStage("update");
        }
      });
    }

    return () => subscription.subscription.unsubscribe();
  }, [code, tokenHash]);

  async function handleRequestReset(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
      return;
    }
    setStatus("sent");
  }

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
      return;
    }

    router.replace("/events");
    router.refresh();
  }

  if (stage === "verifying") {
    return (
      <main className="flex-1 flex items-center justify-center px-4">
        <p className="text-sm text-neutral-600">Verifying your reset link…</p>
      </main>
    );
  }

  if (stage === "error") {
    return (
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-sm w-full text-center space-y-3">
          <h1 className="text-xl font-semibold">Link expired or invalid</h1>
          <p className="text-sm text-neutral-600">{errorMessage}</p>
          <button
            onClick={() => setStage("request")}
            className="text-sm text-esn-blue hover:underline"
          >
            Request a new reset link
          </button>
        </div>
      </main>
    );
  }

  if (stage === "update") {
    return (
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-sm w-full space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-semibold">Set a new password</h1>
            <p className="text-sm text-neutral-600">Choose a new password for your account.</p>
          </div>
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-1">
                New password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-esn-cyan"
                placeholder="••••••••"
              />
            </div>
            {status === "error" && <p className="text-sm text-red-600">{errorMessage}</p>}
            <button
              type="submit"
              disabled={status === "submitting"}
              className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2.5 hover:bg-esn-blue/90 disabled:opacity-50"
            >
              {status === "submitting" ? "Saving…" : "Save new password"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  if (status === "sent") {
    return (
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-sm w-full text-center space-y-3">
          <h1 className="text-xl font-semibold">Check your email</h1>
          <p className="text-sm text-neutral-600">
            We sent a password reset link to <span className="font-medium">{email}</span>. Open
            it on this device to continue.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="max-w-sm w-full space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-xl font-semibold">Reset your password</h1>
          <p className="text-sm text-neutral-600">
            Enter your email and we&apos;ll send you a link to set a new password.
          </p>
        </div>
        <form onSubmit={handleRequestReset} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-esn-cyan"
              placeholder="you@example.com"
            />
          </div>
          {status === "error" && <p className="text-sm text-red-600">{errorMessage}</p>}
          <button
            type="submit"
            disabled={status === "submitting"}
            className="w-full rounded-md bg-esn-blue text-white text-sm font-medium py-2.5 hover:bg-esn-blue/90 disabled:opacity-50"
          >
            {status === "submitting" ? "Sending link…" : "Send reset link"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
