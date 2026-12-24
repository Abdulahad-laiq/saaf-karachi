"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { isConfigured, supabase } from "@/lib/supabase";

type Profile = { id: string; name: string; role: "volunteer" | "admin" };
type Auth = { loading: boolean; profile: Profile | null };

const AuthContext = createContext<Auth>({ loading: true, profile: null });
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(isConfigured ? undefined : null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      // Forget the old profile on logout, so a changed role is read again at the next login.
      if (!session) {
        setProfile(null);
        setFailedFor(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    void supabase
      .from("profiles")
      .select("id, name, role")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!current) return;
        if (data) setProfile(data as Profile);
        else setFailedFor(userId);
      });
    return () => {
      current = false;
    };
  }, [userId]);

  const mine = userId && profile?.id === userId ? profile : null;
  const loading = userId === undefined || (Boolean(userId) && !mine && failedFor !== userId);
  return <AuthContext value={{ loading, profile: mine }}>{children}</AuthContext>;
}

export function LoginPrompt({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="panel mx-auto mt-8 w-full max-w-md p-6 text-center">
      <p className="mb-4">{children}</p>
      <Link className="btn" href={`/login?next=${encodeURIComponent(path)}`}>
        Log in or sign up
      </Link>
    </div>
  );
}
