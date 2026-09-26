"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");

    const supabase = createClient();

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: fullName.trim() ? { full_name: fullName.trim() } : undefined,
        },
      });

      if (error) {
        setStatus("error");
        setErrorMessage(error.message);
        return;
      }

      if (!data.session) {
        setStatus("error");
        setErrorMessage("Could not sign you in automatically — please try logging in.");
        return;
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setStatus("error");
        setErrorMessage(error.message);
        return;
      }
    }

    if (accessCode.trim()) {
      const { error: joinError } = await supabase.rpc("join_event_by_access_code", {
        p_access_code: accessCode.trim().toUpperCase(),
      });
      if (joinError) {
        setStatus("error");
        setErrorMessage(`Signed in, but couldn't join that event: ${joinError.message}`);
        return;
      }
    }

    router.replace("/events");
    router.refresh();
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="max-w-sm w-full space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-xl font-semibold">ESN Task Scheduler</h1>
          <p className="text-sm text-neutral-600">
            {mode === "login" ? "Log in with your email and password." : "Create your account."}
          </p>
        </div>

        <div className="flex rounded-md border border-neutral-300 p-1 text-sm">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setStatus("idle");
              setErrorMessage("");
            }}
            className={`flex-1 rounded py-1.5 font-medium ${
              mode === "login" ? "bg-neutral-900 text-white" : "text-neutral-600"
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setStatus("idle");
              setErrorMessage("");
            }}
            className={`flex-1 rounded py-1.5 font-medium ${
              mode === "signup" ? "bg-neutral-900 text-white" : "text-neutral-600"
            }`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label htmlFor="fullName" className="block text-sm font-medium mb-1">
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Jane Doe"
              />
            </div>
          )}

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
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="password" className="block text-sm font-medium">
                Password
              </label>
              {mode === "login" && (
                <Link href="/reset-password" className="text-xs text-blue-600 hover:underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="••••••••"
            />
          </div>

          <div>
            <label htmlFor="accessCode" className="block text-sm font-medium mb-1">
              Event access code{" "}
              <span className="text-neutral-400 font-normal">(if joining a new event)</span>
            </label>
            <input
              id="accessCode"
              type="text"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm uppercase tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="ABC123"
            />
          </div>

          {status === "error" && <p className="text-sm text-red-600">{errorMessage}</p>}

          <button
            type="submit"
            disabled={status === "submitting"}
            className="w-full rounded-md bg-blue-600 text-white text-sm font-medium py-2.5 hover:bg-blue-700 disabled:opacity-50"
          >
            {status === "submitting"
              ? mode === "login"
                ? "Logging in…"
                : "Creating account…"
              : mode === "login"
              ? "Log in"
              : "Create account"}
          </button>
        </form>
      </div>
    </main>
  );
}
