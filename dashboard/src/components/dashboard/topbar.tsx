"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function Topbar({ email, orgName }: { email: string | null; orgName: string | null }) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="flex h-16 items-center justify-between border-b bg-background px-6">
      <div>
        <div className="text-xs uppercase tracking-wider text-muted-foreground">Organization</div>
        <div className="text-sm font-semibold">{orgName || "—"}</div>
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden text-right md:block">
          <div className="text-xs text-muted-foreground">Signed in as</div>
          <div className="text-sm font-medium">{email}</div>
        </div>
        <Button variant="outline" size="sm" onClick={handleSignOut}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </Button>
      </div>
    </header>
  );
}
