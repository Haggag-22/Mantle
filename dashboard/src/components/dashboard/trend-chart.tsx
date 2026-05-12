"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface TrendDatum {
  day: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export function TrendChart({ data }: { data: TrendDatum[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Detection trend</CardTitle>
        <CardDescription>Events per day, grouped by severity (last 30 days).</CardDescription>
      </CardHeader>
      <CardContent className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <defs>
              {(["critical", "high", "medium", "low"] as const).map((k) => (
                <linearGradient id={`mai-${k}`} key={k} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={`hsl(var(--${k}))`} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={`hsl(var(--${k}))`} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
            <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            {(["critical", "high", "medium", "low"] as const).map((k) => (
              <Area
                key={k}
                type="monotone"
                dataKey={k}
                stackId="1"
                stroke={`hsl(var(--${k}))`}
                fill={`url(#mai-${k})`}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
