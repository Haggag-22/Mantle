import { Badge } from "@/components/ui/badge";
import type { Severity } from "@/lib/types/database";

const LABELS: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <Badge variant={severity} className="uppercase tracking-wider">
      {LABELS[severity]}
    </Badge>
  );
}
