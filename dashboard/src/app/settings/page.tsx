import { Chrome, Copy, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/server";
import type { OrganizationRow, UserRow } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: UserRow | null = null;
  if (user) {
    const profileResult = await supabase
      .from("users")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    profile = profileResult.data as UserRow | null;
  }

  let org: OrganizationRow | null = null;
  if (profile?.org_id) {
    const orgResult = await supabase
      .from("organizations")
      .select("*")
      .eq("id", profile.org_id)
      .maybeSingle();
    org = orgResult.data as OrganizationRow | null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Tenant configuration, extension distribution, and API keys.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Organization</CardTitle>
          <CardDescription>Identity used by the extension to bind installations.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Org ID</Label>
            <div className="flex gap-2">
              <Input readOnly value={org?.id ?? "—"} className="font-mono text-xs" />
              <Button variant="outline" size="icon">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input defaultValue={org?.name ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label>Plan</Label>
            <Input readOnly value={org?.plan ?? "free"} className="capitalize" />
          </div>
          <div className="space-y-1.5">
            <Label>Domain</Label>
            <Input defaultValue={org?.domain ?? ""} placeholder="acme.example" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Distribute the extension</CardTitle>
          <CardDescription>
            Ship the Mantle extension to your employees. The Chrome Web Store listing is
            recommended; for staged rollouts, side-load the signed CRX from this dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button>
            <Chrome className="mr-2 h-4 w-4" /> Open Chrome Web Store listing
          </Button>
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" /> Download signed CRX
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Privacy & retention</CardTitle>
          <CardDescription>
            Defaults follow enterprise best practice. Most settings live on the organization record.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <strong>Retention:</strong> 90 days for alert events (configurable per org via
            ``organizations.settings.retention_days``).
          </p>
          <p>
            <strong>Content storage:</strong> Only SHA-256 hashes and redacted snippets. Raw values
            never leave the employee browser.
          </p>
          <p>
            <strong>AI provider data usage:</strong> We never use your event data to train any
            model.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
