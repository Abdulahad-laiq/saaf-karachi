"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { isConfigured, supabase } from "@/lib/supabase";
import { useAuth } from "./auth";
import logo from "./logo.png";

export function Header() {
  const path = usePathname();
  const { profile, loading } = useAuth();
  const router = useRouter();
  const isAdmin = profile?.role === "admin";
  const opened = useRef(false);

  // An admin who opens the site starts on the dashboard. The Map tab still works after that.
  useEffect(() => {
    if (loading || opened.current) return;
    opened.current = true;
    if (isAdmin && path === "/") router.replace("/dashboard");
  }, [loading, isAdmin, path, router]);

  const links = [
    ...(isAdmin ? [["/dashboard", "Dashboard"]] : []),
    ["/", "Map"],
    ["/report", "Report"],
    ["/cool", "Stay cool"],
  ];
  return (
    <header className="bg-navy text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
        <Link href={isAdmin ? "/dashboard" : "/"} className="mr-auto flex items-center gap-2 font-display text-xl font-bold sm:mr-4 sm:text-2xl">
          <Image src={logo} alt="" width={48} height={48} priority className="size-9 sm:size-12" />
          Saaf Karachi
        </Link>
        <nav className="order-last flex w-full gap-1 sm:order-none sm:mr-auto sm:w-auto" aria-label="Main">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className={`flex min-h-11 items-center whitespace-nowrap rounded-md px-2 font-semibold sm:px-3 ${path === href ? "bg-sun text-navy" : "hover:bg-white/15"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        {profile ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="max-w-20 truncate sm:max-w-32">{profile.name}{isAdmin && " (admin)"}</span>
            <button className="min-h-11 font-semibold underline" onClick={() => void supabase.auth.signOut()}>Log out</button>
          </div>
        ) : (
          !loading && <Link href="/login" className="flex min-h-11 items-center font-semibold underline">Log in</Link>
        )}
      </div>
      {!isConfigured && (
        <p className="bg-sun px-4 py-2 text-navy">
          Setup needed: add your Supabase keys to <code>.env.local</code>, then restart the app. The README has the steps.
        </p>
      )}
    </header>
  );
}
