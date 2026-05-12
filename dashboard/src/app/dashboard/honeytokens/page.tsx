import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import type { HoneytokenRow } from "@/lib/types/database";
import { formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HoneytokensPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("honeytokens")
    .select("*")
    .order("created_at", { ascending: false });
  const tokens = (data as HoneytokenRow[] | null) ?? [];
  const triggered = tokens.filter((t) => t.triggered).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Honeytokens</h1>
        <p className="text-sm text-muted-foreground">
          Decoy credentials injected when an employee overrides a warning. If a token shows up in a
          breach corpus or external alert, we know exactly which session leaked it.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl">{tokens.length}</CardTitle>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Armed</p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl text-critical">{triggered}</CardTitle>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Triggered</p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl">
              {tokens.filter((t) => Date.now() - +new Date(t.created_at) < 7 * 24 * 3600_000).length}
            </CardTitle>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Last 7 days</p>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All honeytokens</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Token preview</th>
                </tr>
              </thead>
              <tbody>
                {tokens.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-12 text-center text-sm text-muted-foreground">
                      No honeytokens armed yet.
                    </td>
                  </tr>
                ) : (
                  tokens.map((t) => (
                    <tr key={t.id} className="border-b">
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatRelativeTime(t.created_at)}
                      </td>
                      <td className="px-4 py-3 text-sm">{t.token_type}</td>
                      <td className="px-4 py-3">
                        {t.triggered ? (
                          <Badge variant="critical">Triggered</Badge>
                        ) : (
                          <Badge variant="secondary">Armed</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {t.token_value.slice(0, 16)}…
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
