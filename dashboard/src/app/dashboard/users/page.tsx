import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import type { UserRow, AlertEventRow } from "@/lib/types/database";
import { formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const supabase = await createClient();
  const [{ data: users }, { data: recentEvents }] = await Promise.all([
    supabase.from("users").select("*").order("created_at", { ascending: false }),
    supabase
      .from("alert_events")
      .select("user_id, severity")
      .gte("event_timestamp", new Date(Date.now() - 7 * 24 * 3600_000).toISOString()),
  ]);

  const riskByUser = new Map<string, { critical: number; high: number; total: number }>();
  for (const e of (recentEvents as Pick<AlertEventRow, "user_id" | "severity">[]) ?? []) {
    if (!e.user_id) continue;
    const row = riskByUser.get(e.user_id) ?? { critical: 0, high: 0, total: 0 };
    row.total += 1;
    if (e.severity === "critical") row.critical += 1;
    if (e.severity === "high") row.high += 1;
    riskByUser.set(e.user_id, row);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
        <p className="text-sm text-muted-foreground">
          Per-employee risk based on detections from the last 7 days.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>People</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium">7d events</th>
                  <th className="px-4 py-3 font-medium">Last heartbeat</th>
                </tr>
              </thead>
              <tbody>
                {(users as UserRow[] | null)?.length ? (
                  (users as UserRow[]).map((u) => {
                    const r = riskByUser.get(u.id);
                    return (
                      <tr key={u.id} className="border-b hover:bg-muted/40">
                        <td className="px-4 py-3 text-sm font-medium">{u.display_name || "—"}</td>
                        <td className="px-4 py-3 text-sm">{u.email}</td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary">{u.role}</Badge>
                        </td>
                        <td className="px-4 py-3 text-sm">{u.department || "—"}</td>
                        <td className="px-4 py-3 text-sm tabular-nums">
                          {r ? (
                            <span>
                              {r.total}
                              {r.critical + r.high > 0 ? (
                                <span className="ml-2 text-xs text-critical">
                                  ({r.critical + r.high} high+)
                                </span>
                              ) : null}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {u.last_heartbeat ? formatRelativeTime(u.last_heartbeat) : "Never"}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">
                      No employees yet. Invite your team to install the extension.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
