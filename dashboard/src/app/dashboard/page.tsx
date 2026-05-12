import { AlertOctagon, Database, Layers, Users } from "lucide-react";

import { AiToolChart } from "@/components/dashboard/ai-tool-chart";
import { LiveEventFeed } from "@/components/dashboard/live-event-feed";
import { StatCard } from "@/components/dashboard/stat-card";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { createClient } from "@/lib/supabase/server";
import type { AlertEventRow } from "@/lib/types/database";

export const dynamic = "force-dynamic";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export default async function DashboardOverview() {
  const supabase = await createClient();

  const today = startOfDay(new Date());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

  const [todayCount, yesterdayCount, criticalCount, recentEvents, atRiskUsers] = await Promise.all([
    supabase
      .from("alert_events")
      .select("id", { count: "exact", head: true })
      .gte("event_timestamp", today.toISOString()),
    supabase
      .from("alert_events")
      .select("id", { count: "exact", head: true })
      .gte("event_timestamp", yesterday.toISOString())
      .lt("event_timestamp", today.toISOString()),
    supabase
      .from("alert_events")
      .select("id", { count: "exact", head: true })
      .in("severity", ["critical", "high"])
      .gte("event_timestamp", today.toISOString()),
    supabase
      .from("alert_events")
      .select("*")
      .order("event_timestamp", { ascending: false })
      .limit(50),
    supabase
      .from("alert_events")
      .select("user_id", { count: "exact" })
      .gte("event_timestamp", thirtyDaysAgo.toISOString()),
  ]);

  const todayN = todayCount.count ?? 0;
  const yesterdayN = yesterdayCount.count ?? 0;
  const deltaPct =
    yesterdayN === 0
      ? todayN === 0
        ? 0
        : 100
      : Math.round(((todayN - yesterdayN) / yesterdayN) * 100);

  const events: AlertEventRow[] = (recentEvents.data as AlertEventRow[] | null) ?? [];

  const aiToolChart = aggregateByTool(events);
  const trendChart = buildTrend(events, thirtyDaysAgo, today);
  const uniqueRiskyUsers = new Set(
    (atRiskUsers.data ?? [])
      .map((r: { user_id: string | null }) => r.user_id)
      .filter((id): id is string => !!id),
  ).size;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Security operations</h1>
        <p className="text-sm text-muted-foreground">
          Live view of every sensitive-data event detected across your AI tool fleet.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Events today" value={todayN} delta={deltaPct} icon={Layers} />
        <StatCard
          label="Critical / High today"
          value={criticalCount.count ?? 0}
          icon={AlertOctagon}
          emphasis={(criticalCount.count ?? 0) > 0 ? "danger" : "default"}
        />
        <StatCard label="Employees at risk (30d)" value={uniqueRiskyUsers} icon={Users} />
        <StatCard
          label="Data types detected"
          value={new Set(events.map((e) => e.detection_category)).size}
          icon={Database}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TrendChart data={trendChart} />
        </div>
        <AiToolChart data={aiToolChart} />
      </div>

      <LiveEventFeed initialEvents={events} />
    </div>
  );
}

function aggregateByTool(events: AlertEventRow[]): { name: string; events: number }[] {
  const tally = new Map<string, number>();
  for (const e of events) tally.set(e.ai_tool, (tally.get(e.ai_tool) ?? 0) + 1);
  return Array.from(tally.entries())
    .map(([name, n]) => ({ name, events: n }))
    .sort((a, b) => b.events - a.events);
}

function buildTrend(events: AlertEventRow[], from: Date, to: Date) {
  const buckets = new Map<string, { critical: number; high: number; medium: number; low: number }>();
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    buckets.set(d.toISOString().slice(0, 10), { critical: 0, high: 0, medium: 0, low: 0 });
  }
  for (const e of events) {
    const day = e.event_timestamp.slice(0, 10);
    const bucket = buckets.get(day);
    if (!bucket) continue;
    bucket[e.severity] += 1;
  }
  return Array.from(buckets.entries()).map(([day, counts]) => ({
    day: day.slice(5),
    ...counts,
  }));
}
