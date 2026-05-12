import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LiveEventFeed } from "@/components/dashboard/live-event-feed";
import { createClient } from "@/lib/supabase/server";
import type { AlertEventRow } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("alert_events")
    .select("*")
    .order("event_timestamp", { ascending: false })
    .limit(200);
  const events = (data as AlertEventRow[] | null) ?? [];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Events</h1>
        <p className="text-sm text-muted-foreground">
          Last 200 detections across your organization. Click any row for full detail.
        </p>
      </div>
      <LiveEventFeed initialEvents={events} />
    </div>
  );
}
