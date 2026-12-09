"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function LogoutButton({
  redirectTo = "/",
  className,
}: {
  redirectTo?: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleLogout}
      className={
        className ||
        "inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3.5 py-2 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
      }
    >
      <LogOut className="h-3.5 w-3.5" />
      {busy ? "Signing out..." : "Sign Out"}
    </button>
  );
}
