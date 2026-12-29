/**
 * SAMPLE DATA — the healthcare dashboard and its calendar. Fictional people
 * and figures. Blocks follow the organisation's modules, as the API will.
 */
import type { CalendarItemKind, CareCalendar, HealthcareOverview, PatientName } from "@/features/overview/types";
import type { WorkspaceAccess } from "@/types/api";
import { ugx } from "./records/helpers";

const UTC_OFFSET_HOURS = 3;

/** Today's calendar date where the sample organisations are. */
const localToday = () => new Date(Date.now() + UTC_OFFSET_HOURS * 36e5).toISOString().slice(0, 10);

const at = (date: string, time: string) => new Date(`${date}T${time}:00+0${UTC_OFFSET_HOURS}:00`).toISOString();

/** The first day of the month `back` months ago. */
function monthStart(back: number) {
  const [y, m] = localToday().split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 10);
}

const daysIn = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

export function healthcareOverview(access: WorkspaceAccess): HealthcareOverview {
  const today = localToday();
  const has = (module: string, permission: string) => access.modules.includes(module) && access.permissions.includes(permission);
  const when = <T>(allowed: boolean, value: T): T | null => (allowed ? value : null);
  const patient = (display_name: string): PatientName => when(access.permissions.includes("healthcare.patient.read"), { display_name });

  const patients = has("healthcare.patients", "healthcare.patient.read");
  const scheduling = has("healthcare.scheduling", "healthcare.appointment.view");
  const homeCare = has("healthcare.home_care", "healthcare.home_visit.view");
  const lab = has("healthcare.laboratory", "healthcare.lab_request.view");
  const medicines = has("healthcare.pharmacy", "healthcare.dispensing.view");

  const wards = [
    { id: "w1", name: "Male medical ward", occupied: 18, beds: 20 },
    { id: "w2", name: "Female medical ward", occupied: 15, beds: 20 },
    { id: "w3", name: "Maternity ward", occupied: 11, beds: 12 },
    { id: "w4", name: "Paediatric ward", occupied: 7, beds: 14 },
  ];
  // Oldest first; the last seven are the months in the design.
  const visits = [[540, 840], [575, 860], [610, 880], [590, 880], [640, 900], [620, 900], [700, 960], [910, 1100], [560, 880], [780, 1000], [860, 1060], [540, 980]];

  return {
    as_of: new Date().toISOString(),
    business_date: today,
    patients: when(patients, {
      total: 2418,
      change_percent: 4.2,
      registered_this_month: 62,
      registered_by_month: [35, 52, 42, 62].map((count, i) => ({ month: monthStart(3 - i), count })),
    }),
    appointments: when(scheduling, { total: 46, change_percent: 12, confirmed: 31, scheduled: 9, completed: 6 }),
    home_care: when(homeCare, { active: 12, in_progress: 8, en_route: 4 }),
    professionals: when(has("healthcare.workforce", "healthcare.rota.view"), {
      total: 27,
      available: 18,
      assigned: 6,
      on_leave: 3,
      team: [
        { id: "p1", full_name: "Esther Nabirye", role: "Registered Nurse", status: "assigned" },
        { id: "p2", full_name: "Dr. Allan Tumusiime", role: "General Practitioner", status: "assigned" },
        { id: "p3", full_name: "Agnes Akol", role: "Nurse · Bedside", status: "available" },
        { id: "p4", full_name: "Dr. Patricia Achieng", role: "General Practitioner", status: "on_leave" },
      ],
    }),
    outpatients: when(has("healthcare.outpatient", "healthcare.visit.view"), { seen_today: 64, waiting_now: 9, average_wait_minutes: 34 }),
    inpatients: when(has("healthcare.inpatient", "healthcare.admission.view"), {
      admitted: wards.reduce((n, w) => n + w.occupied, 0),
      beds_total: wards.reduce((n, w) => n + w.beds, 0),
      admissions_today: 6,
      discharges_today: 4,
      wards,
    }),
    visits_by_month: visits.map(([completed, capacity], i) => {
      const month = monthStart(visits.length - 1 - i);
      return { month, completed, capacity, average_per_day: Math.round(completed / daysIn(month)) };
    }),
    services_this_month: [
      { key: "home_nursing", label: "Home nursing", count: 312 },
      { key: "gp_consults", label: "GP consults", count: 181 },
      { key: "sample_collection", label: "Sample collection", count: 148 },
      { key: "physiotherapy", label: "Physiotherapy", count: 99 },
      { key: "medication_review", label: "Medication review", count: 82 },
    ],
    upcoming_appointments: scheduling
      ? [
          { id: "ap1", starts_at: at(today, "10:00"), patient: patient("Aisha Nalwoga"), service: "Sample collection", location: "Bugolobi" },
          { id: "ap2", starts_at: at(today, "11:30"), patient: patient("Peter Okello"), service: "Physiotherapy", location: "Kololo clinic" },
          { id: "ap3", starts_at: at(today, "13:00"), patient: patient("Rose Atim"), service: "Wound care", location: "Naguru" },
          { id: "ap4", starts_at: at(today, "15:00"), patient: patient("Samuel Opio"), service: "GP consult", location: "Kira" },
          { id: "ap5", starts_at: at(today, "16:00"), patient: patient("Margaret Nambi"), service: "Home nursing", location: "Muyenga" },
        ]
      : [],
    laboratory: when(lab, { completed: 77, processing: 37, awaiting_collection: 18, cancelled: 6 }),
    deliveries: when(medicines, { today: 25, change_percent: 16, in_transit: 4, completed: 11, failed: 1 }),
    billing: when(has("healthcare.billing", "healthcare.billing.view"), {
      collected_this_month: ugx(77_800_000),
      change_percent: 8.1,
      pending: ugx(12_300_000),
      overdue: ugx(6_100_000),
    }),
    recent_events: [
      { id: "e1", occurred_at: at(today, "11:42"), kind: "lab" as const, title: "Lab sample received", patient: patient("Aisha Nalwoga"), detail: "LAB-2412-0381", needs_action: false, show: lab },
      { id: "e2", occurred_at: at(today, "09:36"), kind: "alert" as const, title: "Overdue visit alert", patient: patient("Rose Atim"), detail: "wound care · Brenda Auma", needs_action: true, show: homeCare },
      { id: "e3", occurred_at: at(today, "09:17"), kind: "check_in" as const, title: "Visit check-in (QR)", patient: patient("Joseph Ssempala"), detail: "Dr. Allan Tumusiime", needs_action: false, show: scheduling },
      { id: "e4", occurred_at: at(today, "08:52"), kind: "registration" as const, title: "Patient registered", patient: patient("Samuel Opio"), detail: "P-10241 · Kololo", needs_action: false, show: patients },
      { id: "e5", occurred_at: at(today, "08:45"), kind: "delivery" as const, title: "Medicine dispatched", patient: null, detail: "DLV-2412-0144 · Moses Kiggundu", needs_action: false, show: medicines },
    ].flatMap(({ show, ...event }) => (show ? [event] : [])),
    metrics: [
      { key: "visit_duration", label: "Avg. home-visit duration", value: 46, unit: "min", change: -4, change_unit: "%", improved: true, show: homeCare },
      { key: "on_time", label: "On-time QR check-ins", value: 92, unit: "%", change: 3, change_unit: "%", improved: true, show: scheduling },
      { key: "delivery_success", label: "Delivery success rate", value: 96, unit: "%", change: 1.2, change_unit: "%", improved: true, show: medicines },
      { key: "lab_turnaround", label: "Avg. lab turnaround", value: 3.4, unit: "h", change: 0.3, change_unit: "h", improved: false, show: lab },
    ].flatMap(({ show, ...metric }) => (show ? [metric] : [])),
    tasks: [
      { id: "t1", kind: "visit_overdue", title: "1 home visit is overdue", detail: "Wound care in Naguru", severity: "high" as const, due_at: null, target: "home-care" },
      { id: "t2", kind: "ward_capacity", title: "Maternity ward is at 92% occupancy", detail: "11 of 12 beds occupied", severity: "high" as const, due_at: null, target: "inpatients" },
      { id: "t3", kind: "delivery_failed", title: "1 medicine delivery failed", detail: "Rebook it with the patient", severity: "high" as const, due_at: null, target: "pharmacy" },
      { id: "t4", kind: "samples", title: "18 lab samples are waiting to be collected", detail: "Oldest requested yesterday", severity: "medium" as const, due_at: null, target: "laboratory" },
      { id: "t5", kind: "rota_gap", title: "Night shift on Thursday has no nurse assigned", detail: "Bedside team", severity: "medium" as const, due_at: new Date(Date.now() + 52 * 36e5).toISOString(), target: "staff-rota" },
      { id: "t6", kind: "claims", title: "14 insurance claims are ready to submit", detail: "AAR, Jubilee and other insurers", severity: "low" as const, due_at: null, target: "healthcare-billing" },
    ].filter((t) => (t.target !== "home-care" || homeCare) && (t.target !== "inpatients" || access.modules.includes("healthcare.inpatient"))),
  };
}

const ITEMS: [CalendarItemKind, string, string, string][] = [
  ["appointment", "GP visit", "Joseph Ssempala", "09:15"],
  ["lab_collection", "Lab collection", "Aisha Nalwoga", "10:00"],
  ["home_visit", "Home visit", "Florence Akello", "10:30"],
];

export function careCalendar(month: string, access: WorkspaceAccess): CareCalendar {
  const today = localToday();
  const readable = access.permissions.includes("healthcare.patient.read");
  const homeCare = access.modules.includes("healthcare.home_care");
  // Days of the month with something booked, and which of ITEMS.
  const plan: Record<number, number[]> = { 4: [0], 9: [1], 12: [2], 15: [0, 1], 18: [0], 22: [1, 2], 26: [0], 30: [2, 0] };
  const last = daysIn(month);
  const entries = Object.entries(plan).filter(([day]) => Number(day) <= last);
  if (today.startsWith(month)) {
    const day = String(Number(today.slice(8)));
    const rest = entries.filter(([d]) => d !== day);
    entries.splice(0, entries.length, ...rest, [day, [0, 1, 2]]);
  }
  return {
    month,
    days: entries
      .map(([day, items]) => {
        const date = `${month}-${day.padStart(2, "0")}`;
        return {
          date,
          items: items.map((i) => ({
            id: `${date}-${i}`,
            starts_at: at(date, ITEMS[i][3]),
            kind: ITEMS[i][0] === "home_visit" && !homeCare ? ("appointment" as const) : ITEMS[i][0],
            label: ITEMS[i][0] === "home_visit" && !homeCare ? "Clinic visit" : ITEMS[i][1],
            patient: readable ? { display_name: ITEMS[i][2] } : null,
          })),
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
