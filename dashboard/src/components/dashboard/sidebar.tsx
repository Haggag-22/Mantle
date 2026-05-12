"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Eye,
  FileText,
  Globe,
  KeyRound,
  Settings,
  Shield,
  Users,
} from "lucide-react";

import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: Activity },
  { href: "/dashboard/events", label: "Events", icon: AlertTriangle },
  { href: "/dashboard/shadow-ai", label: "Shadow AI", icon: Globe },
  { href: "/dashboard/users", label: "Employees", icon: Users },
  { href: "/dashboard/policies", label: "Policies", icon: Shield },
  { href: "/dashboard/honeytokens", label: "Honeytokens", icon: KeyRound },
  { href: "/dashboard/reports", label: "Reports", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 border-r bg-card/40 md:flex md:flex-col">
      <div className="flex h-16 items-center gap-2 border-b px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-sm font-bold text-white">
          S
        </div>
        <div>
          <div className="text-sm font-semibold leading-none">Mantle</div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Employee AI Protection
          </div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 p-3 text-sm">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 font-medium transition-colors",
                active
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Eye className="h-3.5 w-3.5" />
          <span>Privacy-first DLP</span>
        </div>
        <p className="mt-1 leading-snug">
          Sensitive values never leave the employee browser. We only store hashes and redacted
          snippets.
        </p>
      </div>
    </aside>
  );
}
