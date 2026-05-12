import { redirect } from "next/navigation";

import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { createClient } from "@/lib/supabase/server";
import type { OrganizationRow, UserRow } from "@/lib/types/database";

const DEV_BYPASS = process.env.NEXT_PUBLIC_DEV_BYPASS === "1";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Dev bypass: skip auth + profile lookup entirely. The seeded Demo Org's
  // name is fetched anonymously through the dev-only RLS policy.
  if (DEV_BYPASS) {
    const supabase = await createClient();
    const orgResult = await supabase
      .from("organizations")
      .select("name")
      .eq("id", "00000000-0000-0000-0000-000000000001")
      .maybeSingle();
    const orgName =
      (orgResult.data as { name: string } | null)?.name ?? "Demo Org";

    return (
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex flex-1 flex-col">
          <Topbar email="dev@mantle.local" orgName={orgName} />
          <main className="flex-1 overflow-y-auto bg-muted/30 p-6">{children}</main>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profileResult = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  const profile = profileResult.data as UserRow | null;

  let org: { name: string } | null = null;
  if (profile?.org_id) {
    const orgResult = await supabase
      .from("organizations")
      .select("*")
      .eq("id", profile.org_id)
      .maybeSingle();
    const orgData = orgResult.data as OrganizationRow | null;
    org = orgData ? { name: orgData.name } : null;
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col">
        <Topbar email={user.email ?? null} orgName={org?.name ?? null} />
        <main className="flex-1 overflow-y-auto bg-muted/30 p-6">{children}</main>
      </div>
    </div>
  );
}
