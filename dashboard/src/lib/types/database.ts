// Hand-written database types matching `supabase/migrations/0001_init.sql`.
// In a full production setup, generate these via
//   supabase gen types typescript --project-id ... --schema public
// and commit the file.
//
// IMPORTANT: rows are declared as `type` aliases (not `interface`) because
// the supabase-js `GenericTable` constraint requires `Row` to be
// assignable to `Record<string, unknown>`, and TypeScript open-ended
// interfaces do not satisfy that constraint.

export type Severity = "critical" | "high" | "medium" | "low";
export type ActionTaken = "blocked" | "warned" | "redacted" | "override" | "allowed";
export type Role = "owner" | "admin" | "security_analyst" | "employee";

export type AlertEventRow = {
  id: string;
  org_id: string;
  user_id: string | null;
  device_fingerprint: string | null;
  event_timestamp: string;
  received_at: string;
  ai_tool: string;
  ai_tool_url: string | null;
  session_id: string | null;
  detection_tier: number;
  detection_category: string;
  severity: Severity;
  confidence: number | null;
  action_taken: ActionTaken;
  employee_override: boolean;
  content_hash: string | null;
  content_snippet: string | null;
  content_length: number;
  honeytoken_id: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  review_notes: string | null;
  created_at: string;
};

export type UserRow = {
  id: string;
  org_id: string;
  email: string;
  role: Role;
  display_name: string | null;
  department: string | null;
  is_active: boolean;
  last_heartbeat: string | null;
  created_at: string;
};

export type OrganizationRow = {
  id: string;
  name: string;
  domain: string | null;
  plan: "free" | "team" | "enterprise";
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type DetectionPolicyRow = {
  id: string;
  org_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  tier1_enabled: boolean;
  tier2_enabled: boolean;
  tier3_enabled: boolean;
  categories_blocked: string[];
  categories_warned: string[];
  action_on_critical: "block" | "warn" | "log" | "allow";
  action_on_high: "block" | "warn" | "log" | "allow";
  action_on_medium: "block" | "warn" | "log" | "allow";
  action_on_low: "block" | "warn" | "log" | "allow";
  allow_employee_override: boolean;
  created_at: string;
  updated_at: string;
};

export type ShadowAiVisitRow = {
  id: string;
  org_id: string;
  user_id: string | null;
  site_url: string;
  site_name: string | null;
  vendor: string | null;
  is_authorized: boolean | null;
  visit_count: number;
  first_seen: string;
  last_seen: string;
};

export type HoneytokenRow = {
  id: string;
  org_id: string | null;
  user_id: string | null;
  token_type: string;
  token_value: string;
  alert_event_id: string | null;
  triggered: boolean;
  triggered_at: string | null;
  triggered_source: string | null;
  created_at: string;
};

type TableShape<Row> = {
  Row: Row;
  Insert: Row;
  Update: Row;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      alert_events: TableShape<AlertEventRow>;
      users: TableShape<UserRow>;
      organizations: TableShape<OrganizationRow>;
      detection_policies: TableShape<DetectionPolicyRow>;
      shadow_ai_visits: TableShape<ShadowAiVisitRow>;
      honeytokens: TableShape<HoneytokenRow>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
