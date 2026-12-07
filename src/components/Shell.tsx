"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { isConfigured, supabase } from "@/lib/supabase";

function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!isConfigured) return;
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSignedIn(Boolean(s)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

export function Header() {
  const signedIn = useSignedIn();
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-zinc-800">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span aria-hidden>📇</span> Ojigi
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {signedIn && (
            <>
              <Link href="/scan" className="hidden font-medium sm:inline">
                Scan a card
              </Link>
              <button className="text-zinc-500" onClick={() => supabase().auth.signOut()}>
                Sign out
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function BottomNav() {
  const signedIn = useSignedIn();
  const path = usePathname();
  if (!signedIn) return null;
  const item = (href: string, label: string, icon: string) => (
    <Link
      href={href}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs ${path === href ? "font-semibold" : "text-zinc-500"}`}
    >
      <span className="text-xl" aria-hidden>
        {icon}
      </span>
      {label}
    </Link>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-200 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden dark:border-zinc-800">
      <div className="mx-auto flex max-w-3xl">
        {item("/", "Cards", "🗂️")}
        {item("/scan", "Scan", "📷")}
      </div>
    </nav>
  );
}
