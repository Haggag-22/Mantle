import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import type { ShadowAiVisitRow } from "@/lib/types/database";
import { formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_VARIANTS = {
  authorized: { label: "Authorized", className: "bg-emerald-500/10 text-emerald-600" },
  blocked: { label: "Blocked", className: "bg-critical/10 text-critical" },
  pending: { label: "Under review", className: "bg-medium/10 text-medium" },
};

export default async function ShadowAiPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shadow_ai_visits")
    .select("*")
    .order("last_seen", { ascending: false });
  const sites = (data as ShadowAiVisitRow[] | null) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Shadow AI discovery</h1>
        <p className="text-sm text-muted-foreground">
          Every AI tool an employee has visited, whether or not it is on your approved list. Use this
          to build an enterprise AI inventory in one click.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Discovered AI tools</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Tool</th>
                  <th className="px-4 py-3 font-medium">Vendor</th>
                  <th className="px-4 py-3 font-medium">Visits</th>
                  <th className="px-4 py-3 font-medium">Last seen</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {sites.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-sm text-muted-foreground">
                      No discovered AI tools yet. Install the extension on employee browsers to populate
                      this view.
                    </td>
                  </tr>
                ) : (
                  sites.map((site) => {
                    const status =
                      site.is_authorized === true
                        ? STATUS_VARIANTS.authorized
                        : site.is_authorized === false
                          ? STATUS_VARIANTS.blocked
                          : STATUS_VARIANTS.pending;
                    return (
                      <tr key={site.id} className="border-b hover:bg-muted/40">
                        <td className="px-4 py-3 text-sm font-medium">
                          {site.site_name || site.site_url}
                          <div className="text-xs text-muted-foreground">{site.site_url}</div>
                        </td>
                        <td className="px-4 py-3 text-sm">{site.vendor || "—"}</td>
                        <td className="px-4 py-3 text-sm tabular-nums">{site.visit_count}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {formatRelativeTime(site.last_seen)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className={status.className}>
                            {status.label}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
