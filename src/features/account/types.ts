import type { Timestamp, UUID } from "@/types/api";

export interface Profile {
  full_name: string;
  email: string;
  /** Set while a change of email waits for confirmation. */
  pending_email: string | null;
  phone_e164: string | null;
  job_title: string | null;
  locale: string;
  timezone: string | null;
}

export interface UserSession {
  id: UUID;
  device: string;
  browser: string;
  platform: "desktop" | "mobile" | "tablet";
  location: string;
  ip_address: string;
  last_active_at: Timestamp;
  created_at: Timestamp;
  current: boolean;
}

export interface SecurityOverview {
  mfa: { enabled: boolean; method: "sms" | "authenticator" | null; phone_hint: string | null; enabled_at: Timestamp | null };
  password_changed_at: Timestamp | null;
  sessions: UserSession[];
}
