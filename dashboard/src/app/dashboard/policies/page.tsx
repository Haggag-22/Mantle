import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import type { DetectionPolicyRow } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function PoliciesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("detection_policies")
    .select("*")
    .order("created_at", { ascending: false });
  const policies = (data as DetectionPolicyRow[] | null) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Detection policies</h1>
          <p className="text-sm text-muted-foreground">
            Control which categories block, warn, or log. Policies apply to every employee in your
            organization.
          </p>
        </div>
        <Button>New policy</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {policies.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No custom policies yet</CardTitle>
              <CardDescription>
                The extension is running with the default policy: block on credentials and PII, warn on
                source code and business-sensitive content.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          policies.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{p.name}</CardTitle>
                    <CardDescription>{p.description}</CardDescription>
                  </div>
                  <Badge variant={p.is_active ? "default" : "outline"}>
                    {p.is_active ? "Active" : "Disabled"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex flex-wrap gap-2">
                  {p.tier1_enabled ? <Badge variant="secondary">Tier 1</Badge> : null}
                  {p.tier2_enabled ? <Badge variant="secondary">Tier 2</Badge> : null}
                  {p.tier3_enabled ? <Badge variant="secondary">Tier 3</Badge> : null}
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Categories blocked
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {p.categories_blocked.map((c) => (
                      <Badge key={c} variant="critical" className="lowercase">
                        {c.replace(/_/g, " ")}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Categories warned
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {p.categories_warned.map((c) => (
                      <Badge key={c} variant="medium" className="lowercase">
                        {c.replace(/_/g, " ")}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  Employee override:{" "}
                  <strong>{p.allow_employee_override ? "Allowed" : "Disabled"}</strong>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
