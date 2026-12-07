"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { isConfigured, supabase } from "@/lib/supabase";

const UserContext = createContext<User | null>(null);

export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser must be used inside AuthGate");
  return user;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isConfigured);

  useEffect(() => {
    if (!isConfigured) return;
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data } = sb.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!isConfigured) {
    return (
      <div className="panel space-y-2">
        <h2 className="text-lg font-semibold">Almost there</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
          <code>.env.local</code> (see the README), then restart the app.
        </p>
      </div>
    );
  }
  if (loading) return <p className="py-10 text-center text-sm text-zinc-500">Loading…</p>;
  if (!user) return <SignIn />;
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}

function SignIn() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const sb = supabase();
    if (mode === "signin") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMessage(error.message);
    } else {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setMessage(error.message);
      else if (!data.session) setMessage("Check your email to confirm your account, then sign in here.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="panel mx-auto mt-6 max-w-sm space-y-4">
      <div>
        <h2 className="text-xl font-semibold">{mode === "signin" ? "Sign in" : "Create your account"}</h2>
        <p className="text-sm text-zinc-500">Your cards sync across your phone and computer.</p>
      </div>
      <input
        className="input"
        type="email"
        autoComplete="email"
        placeholder="Email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        className="input"
        type="password"
        autoComplete={mode === "signin" ? "current-password" : "new-password"}
        placeholder="Password (8+ characters)"
        minLength={8}
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {message && <p className="text-sm text-amber-700 dark:text-amber-400">{message}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
      </button>
      <button
        type="button"
        className="w-full text-sm text-zinc-500 underline"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setMessage(null);
        }}
      >
        {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
      </button>
    </form>
  );
}
