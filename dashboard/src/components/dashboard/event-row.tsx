"use client";

import { Badge } from "@/components/ui/badge";
import { SeverityBadge } from "@/components/dashboard/severity-badge";
import type { AlertEventRow } from "@/lib/types/database";
import { formatRelativeTime } from "@/lib/utils";

const ACTION_STYLES: Record<string, string> = {
  blocked: "bg-critical/10 text-critical",
  warned: "bg-medium/10 text-medium",
  redacted: "bg-emerald-500/10 text-emerald-600",
  override: "bg-high/10 text-high",
  allowed: "bg-secondary text-muted-foreground",
};

export function EventRow({
  event,
  onClick,
}: {
  event: AlertEventRow;
  onClick?: (e: AlertEventRow) => void;
}) {
  return (
    <tr
      onClick={() => onClick?.(event)}
      className="cursor-pointer border-b transition-colors hover:bg-muted/40"
    >
      <td className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
        {formatRelativeTime(event.event_timestamp)}
      </td>
      <td className="px-4 py-3 text-sm font-medium">
        {event.user_id ? event.user_id.slice(0, 8) : "—"}
      </td>
      <td className="px-4 py-3 text-sm">{event.ai_tool}</td>
      <td className="px-4 py-3 text-sm">{event.detection_category.replace(/_/g, " ")}</td>
      <td className="px-4 py-3">
        <SeverityBadge severity={event.severity} />
      </td>
      <td className="px-4 py-3">
        <Badge variant="outline" className={ACTION_STYLES[event.action_taken] ?? ""}>
          {event.action_taken}
        </Badge>
      </td>
    </tr>
  );
}
