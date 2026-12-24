"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth";
import { supabase } from "@/lib/supabase";

function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  // Only follow links inside this app.
  return /^\/[a-z0-9/-]*$/i.test(next) && !next.startsWith("//") ? next : null;
}

export default function LoginPage() {
  const router = useRouter();
  const { profile } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) router.replace(nextPath() ?? (profile.role === "admin" ? "/dashboard" : "/"));
  }, [profile, router]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setBusy(true);
    setMessage(null);
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage(error.message);
    } else {
      const name = String(form.get("name")).trim();
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
      if (error) setMessage(error.message);
      else if (!data.session) setMessage("Check your email to confirm your account, then log in.");
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto w-full max-w-md p-4 pt-8">
      <h1 className="mb-4 text-3xl">{mode === "login" ? "Log in" : "Volunteer sign-up"}</h1>
      <form onSubmit={submit} className="panel space-y-4 p-5">
        {mode === "signup" && (
          <label className="block">
            <span className="mb-1 block font-semibold">Name</span>
            <input className="field" name="name" required maxLength={60} autoComplete="name" />
            <span className="text-sm text-muted">Shown on the clean-ups you claim.</span>
          </label>
        )}
        <label className="block">
          <span className="mb-1 block font-semibold">Email</span>
          <input className="field" name="email" type="email" required autoComplete="email" />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">Password</span>
          <input className="field" name="password" type="password" required minLength={mode === "signup" ? 8 : undefined} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          {mode === "signup" && <span className="text-sm text-muted">At least 8 characters.</span>}
        </label>
        {message && <p role="alert" className="rounded-md bg-sun p-3 font-semibold">{message}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}</button>
      </form>
      <p className="mt-4 text-center">
        {mode === "login" ? "New volunteer?" : "Already have an account?"}{" "}
        <button className="min-h-11 font-semibold text-leaf underline" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(null); }}>
          {mode === "login" ? "Sign up" : "Log in"}
        </button>
      </p>
      {mode === "login" && <p className="text-center text-sm text-muted">Admins log in here too.</p>}
    </div>
  );
}
