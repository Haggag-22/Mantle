"use client";

import { CheckCircle2, ExternalLink, KeyRound, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SeverityBadge } from "@/components/dashboard/severity-badge";
import type { AlertEventRow } from "@/lib/types/database";

interface Props {
  event: AlertEventRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EventDetailDrawer({ event, open, onOpenChange }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        {event ? (
          <div className="flex h-full flex-col">
            <SheetHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <SheetTitle>{event.detection_category.replace(/_/g, " ")}</SheetTitle>
                  <SheetDescription>
                    {event.ai_tool} · {new Date(event.event_timestamp).toLocaleString()}
                  </SheetDescription>
                </div>
                <SeverityBadge severity={event.severity} />
              </div>
            </SheetHeader>

            <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
              <DetailItem label="Action" value={event.action_taken} />
              <DetailItem label="Tier" value={`Tier ${event.detection_tier}`} />
              <DetailItem
                label="Confidence"
                value={`${Math.round((event.confidence ?? 0) * 100)}%`}
              />
              <DetailItem
                label="Override"
                value={event.employee_override ? "Yes" : "No"}
              />
              <DetailItem label="Employee" value={event.user_id ?? "—"} />
              <DetailItem label="Session" value={event.session_id ?? "—"} />
              <DetailItem label="Device" value={event.device_fingerprint ?? "—"} />
              <DetailItem label="Length" value={`${event.content_length} chars`} />
            </div>

            <div className="mt-6">
              <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                Redacted snippet
              </div>
              <pre className="max-h-48 overflow-auto rounded-md border bg-muted/40 p-3 text-xs font-mono">
                {event.content_snippet || "(no snippet preserved)"}
              </pre>
            </div>

            {event.ai_tool_url ? (
              <div className="mt-4">
                <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                  AI Tool URL
                </div>
                <a
                  href={event.ai_tool_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline"
                >
                  {event.ai_tool_url}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : null}

            {event.honeytoken_id ? (
              <div className="mt-4 rounded-md border bg-amber-50 p-3 text-sm">
                <div className="flex items-center gap-2 font-medium text-amber-900">
                  <KeyRound className="h-4 w-4" />
                  Honeytoken armed
                </div>
                <p className="mt-1 text-amber-900/80">
                  A decoy credential ({event.honeytoken_id}) was injected when the employee
                  overrode this warning. If it appears in the wild, we will alert you instantly.
                </p>
              </div>
            ) : null}

            <div className="mt-auto flex items-center gap-2 border-t pt-4">
              <Button variant="default">
                <CheckCircle2 className="mr-2 h-4 w-4" /> Mark reviewed
              </Button>
              <Button variant="outline">
                <ShieldAlert className="mr-2 h-4 w-4" /> Escalate
              </Button>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 break-words font-medium">
        {typeof value === "string" ? <Badge variant="secondary">{value}</Badge> : value}
      </div>
    </div>
  );
}
