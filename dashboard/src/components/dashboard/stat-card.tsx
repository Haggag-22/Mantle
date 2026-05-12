import { type LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  delta?: number;
  icon: LucideIcon;
  emphasis?: "default" | "danger" | "warning";
}

export function StatCard({ label, value, delta, icon: Icon, emphasis = "default" }: StatCardProps) {
  const accent =
    emphasis === "danger"
      ? "bg-critical/10 text-critical"
      : emphasis === "warning"
        ? "bg-medium/10 text-medium"
        : "bg-secondary text-foreground";

  return (
    <Card>
      <CardContent className="flex items-start gap-4 p-5">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", accent)}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <div className="text-3xl font-semibold tabular-nums">{value}</div>
            {typeof delta === "number" ? (
              <span
                className={cn(
                  "text-xs font-medium",
                  delta > 0 ? "text-critical" : delta < 0 ? "text-emerald-600" : "text-muted-foreground",
                )}
              >
                {delta > 0 ? "+" : ""}
                {delta}% vs yesterday
              </span>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
