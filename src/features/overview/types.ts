import type { CalendarDate, Money, Timestamp, UUID } from "@/types/api";

/**
 * PROPOSED CONTRACTS — overview endpoints are not yet specified in the server
 * docs. Each field answers an operational question; nothing here is decorative.
 */

export type Severity = "high" | "medium" | "low";

export interface AttentionItem {
  id: UUID;
  kind: string;
  title: string;
  detail: string;
  severity: Severity;
  due_at: Timestamp | null;
  /** Nav item id the item links to, e.g. "invoicing". */
  target: string | null;
}

/**
 * GET /api/v1/overview/business/?branch=
 *
 * A block is null when the member lacks its permission or the server has no figures for it.
 */
export interface BusinessOverview {
  as_of: Timestamp;
  business_date: CalendarDate;
  sales_today: { total: Money; count: number; same_day_last_week: Money | null } | null;
  receivables: { outstanding: Money; open_count: number; overdue: Money; overdue_count: number } | null;
  stock: { low_stock_count: number; out_of_stock_count: number; expiring_30d_count: number; expired_count: number } | null;
  attention: AttentionItem[];
  /**
   * Monthly sales for the current year to date, with the same month a year
   * earlier. Months not yet reached are omitted.
   */
  sales_by_month: { month: CalendarDate; current: Money; previous: Money | null }[] | null;
  /** Expenses this month by category, largest first; the tail is folded into key "other". */
  expenses_this_month: { total: Money; categories: { key: string; label: string; amount: Money }[] } | null;
  /** Products at or below their reorder level, most urgent first (a preview; the full list is in Inventory). */
  stock_alerts: {
    id: UUID;
    sku: string;
    name: string;
    on_hand: number;
    reorder_level: number;
    status: "low" | "out";
  }[] | null;
  stock_alerts_total: number;
  /** The latest, newest first; not only today's. */
  recent_sales: {
    id: UUID;
    reference: string;
    branch_name: string;
    occurred_at: Timestamp;
    payment_method: "cash" | "mobile_money" | "card" | "bank_transfer" | "mixed" | null;
    total: Money;
    status: "completed" | "unpaid" | "partly_paid" | "voided" | "refunded";
  }[] | null;
}

/** null when the viewer lacks healthcare.patient.read; the server omits the name. */
export type PatientName = { display_name: string } | null;

/** Percentage change against the previous period; null when there is nothing to compare with. */
type Change = number | null;

export type DutyStatus = "available" | "assigned" | "on_leave";

export type CareEventKind = "lab" | "alert" | "check_in" | "registration" | "delivery";

/**
 * GET /api/v1/overview/healthcare/?branch=
 *
 * The same for every kind of provider (home care, clinic, hospital). A block
 * is null when the organisation lacks the module or the member lacks the
 * permission. No clinical detail (diagnoses, notes, results) is ever part of it.
 */
export interface HealthcareOverview {
  as_of: Timestamp;
  business_date: CalendarDate;
  patients: {
    total: number;
    change_percent: Change;
    registered_this_month: number;
    /** New registrations, last five months, oldest first. */
    registered_by_month: { month: CalendarDate; count: number }[];
  } | null;
  appointments: { total: number; change_percent: Change; confirmed: number; scheduled: number; completed: number } | null;
  home_care: { active: number; in_progress: number; en_route: number } | null;
  professionals: {
    total: number;
    available: number;
    assigned: number;
    on_leave: number;
    /** A preview; the full list is in Staff Scheduling. */
    team: { id: UUID; full_name: string; role: string; status: DutyStatus }[];
  } | null;
  outpatients: { seen_today: number; waiting_now: number; average_wait_minutes: number | null } | null;
  inpatients: {
    admitted: number;
    beds_total: number;
    admissions_today: number;
    discharges_today: number;
  } | null;
  /** The last twelve months, oldest first. */
  visits_by_month: { month: CalendarDate; completed: number; /** null when capacity isn't planned in the system. */ capacity: number | null; average_per_day: number }[];
  /** Visits this month by service, largest first, at most five; the tail is folded into key "other". */
  services_this_month: { key: string; label: string; count: number }[];
  /** The next five. null when names need two-step verification first. */
  upcoming_appointments: { id: UUID; starts_at: Timestamp; patient: PatientName; service: string; location: string }[] | null;
  /** What opens them when they are null: the authenticator app, or a code by email. */
  names_need?: "app" | "email";
  /** Samples over the last seven days. */
  laboratory: { completed: number; processing: number; awaiting_collection: number; cancelled: number } | null;
  deliveries: { today: number; change_percent: Change; in_transit: number; completed: number; failed: number } | null;
  billing: { collected_this_month: Money; change_percent: Change; pending: Money; overdue: Money } | null;
  /** Newest first, at most five. null when the server doesn't record them. */
  recent_events: {
    id: UUID;
    occurred_at: Timestamp;
    kind: CareEventKind;
    title: string;
    patient: PatientName;
    detail: string;
    needs_action: boolean;
  }[] | null;
  metrics: {
    key: string;
    label: string;
    value: number;
    unit: string;
    /** Change against last week, in `change_unit`. `improved` decides the colour: a shorter wait is good. */
    change: number;
    change_unit: string;
    improved: boolean;
  }[] | null;
  tasks: AttentionItem[];
}

export type CalendarItemKind = "appointment" | "lab_collection" | "home_visit";

/** GET /api/v1/healthcare/calendar/?month=YYYY-MM&branch= — days without items are omitted. */
export interface CareCalendar {
  month: string;
  days: {
    date: CalendarDate;
    items: { id: UUID; starts_at: Timestamp; kind: CalendarItemKind; label: string; patient: PatientName }[];
  }[];
}
