"use client";

import { useEffect, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EventRow } from "@/components/dashboard/event-row";
import { EventDetailDrawer } from "@/components/dashboard/event-detail-drawer";
import { createClient } from "@/lib/supabase/client";
import type { AlertEventRow } from "@/lib/types/database";

export function LiveEventFeed({ initialEvents }: { initialEvents: AlertEventRow[] }) {
  const [events, setEvents] = useState<AlertEventRow[]>(initialEvents);
  const [selected, setSelected] = useState<AlertEventRow | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("alert-events-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "alert_events" },
        (payload) => {
          const row = payload.new as AlertEventRow;
          setEvents((prev) => [row, ...prev].slice(0, 100));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Live event feed</CardTitle>
      </CardHeader>
      <CardContent className="px-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">AI Tool</th>
                <th className="px-4 py-3 font-medium">Data Type</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    No events yet. Once your team installs the extension, detections will appear here in
                    real time.
                  </td>
                </tr>
              ) : (
                events.map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    onClick={(e) => {
                      setSelected(e);
                      setDrawerOpen(true);
                    }}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
      <EventDetailDrawer event={selected} open={drawerOpen} onOpenChange={setDrawerOpen} />
    </Card>
  );
}
