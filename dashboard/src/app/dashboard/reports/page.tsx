import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Export events and compliance evidence in CSV. All exports respect the 90-day retention
          policy set on your organization.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Event audit (CSV)</CardTitle>
            <CardDescription>
              All detection events in the configured date range. Suitable for SOC 2 / ISO 27001
              evidence.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" /> Download (last 30 days)
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Employee risk summary</CardTitle>
            <CardDescription>
              Top 10 employees by detection volume, severity-weighted.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" /> Download (last 30 days)
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
