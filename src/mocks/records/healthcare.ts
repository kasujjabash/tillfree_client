/**
 * SAMPLE DATA — healthcare module records for the mock API. Fictional.
 *
 * Only Kijani Medical Centre (KIJANI_ID) has healthcare data. Every module
 * draws its patients from one shared register so names and patient numbers
 * line up across Patients, Appointments, Laboratory, Billing and the rest.
 * Most rows are at Ntinda; some are at Kansanga (hidden from Ntinda-only staff).
 */
import type { Admission } from "@/features/healthcare/components/inpatients-screen";
import type { ImagingRequest } from "@/features/healthcare/components/imaging-screen";
import type { LabRequest } from "@/features/healthcare/components/laboratory-screen";
import type { Visit } from "@/features/healthcare/components/outpatients-screen";
import type { Patient } from "@/features/healthcare/components/patients-screen";
import type { Bill } from "@/features/healthcare/components/billing-screen";
import type { Prescription } from "@/features/healthcare/components/pharmacy-screen";
import type { Shift } from "@/features/healthcare/components/rota-screen";
import type { Appointment } from "@/features/healthcare/components/appointments-screen";
import {
  CASH,
  CLINIC_SERVICES,
  CLINIC_STAFF,
  CLINICIANS,
  type Clinic,
  DISTRICTS,
  DRUGS,
  IMAGING_EXAMS,
  INSURERS,
  LAB_TESTS,
  type PatientRef,
  RELATIONSHIPS,
  SHIFT_TIMES,
  type ShiftKind,
  type StaffRole,
  WARDS,
} from "@/features/healthcare/reference";
import type { Money } from "@/types/api";
import { between, KIJANI_BRANCHES, KIJANI_ID, perOrg, personName, pick, type Rand, seeded, sumMoney, ugPhone, ugx, weighted } from "./helpers";
import type { CreateContext, MockResource } from "./index";

// ─── Time helpers (Kampala, UTC+3) ─────────────────────────────────────────

const MIN = 6e4;
const HOUR = 36e5;
const DAY = 864e5;
const pad = (n: number) => String(n).padStart(2, "0");
/** Kampala calendar day "YYYY-MM-DD" of an instant. */
const kampalaDay = (t: string | number) => new Date(new Date(t).getTime() + 3 * HOUR).toISOString().slice(0, 10);
const today = () => kampalaDay(Date.now());
const shiftDay = (day: string, offset: number) => new Date(Date.parse(`${day}T00:00:00Z`) + offset * DAY).toISOString().slice(0, 10);
/** Instant for a Kampala wall-clock time, `offset` days from today. */
const at = (offset: number, h: number, m = 0) => new Date(`${shiftDay(today(), offset)}T${pad(h)}:${pad(m)}:00+03:00`).toISOString();
const ago = (minutes: number) => new Date(Date.now() - minutes * MIN).toISOString();
const plus = (iso: string, minutes: number) => new Date(new Date(iso).getTime() + minutes * MIN).toISOString();
const isPast = (iso: string) => new Date(iso).getTime() <= Date.now();
const minutesBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / MIN);
/** Parses a form date ("YYYY-MM-DD") + time ("HH:MM") as Kampala time. */
const kampalaInput = (date: string, time = "00:00") => new Date(`${date}T${time}:00+03:00`);

const NTINDA = KIJANI_BRANCHES[0];
const KANSANGA = KIJANI_BRANCHES[1];
/** Roughly four in five rows at Ntinda. */
const siteFor = (rand: Rand, ntindaShare = 0.8) => (rand() < ntindaShare ? NTINDA : KANSANGA);

function shuffle<T>(rand: Rand, items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type FieldError = { field: string; code: string; message: string };
const invalid = (field: string, message: string, code = "invalid"): { errors: FieldError[] } => ({ errors: [{ field, code, message }] });
const money = (v: unknown): number => (v && typeof v === "object" && "amount" in v ? Number((v as Money).amount) : 0);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const branchFrom = (ctx: CreateContext, id: unknown) => {
  const b = ctx.access.branches.find((x) => x.id === id) ?? ctx.access.branches[0];
  return b ? { id: b.id, name: b.name } : null;
};
const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

// ─── Patient register (shared) ─────────────────────────────────────────────

const FEMALE = new Set(["Grace", "Sarah", "Ruth", "Esther", "Faith", "Joan", "Mercy", "Rebecca", "Agnes", "Lillian", "Doreen", "Winnie", "Brenda", "Christine", "Juliet", "Sharon", "Prossy", "Harriet", "Annet", "Phiona"]);
const sexOf = (name: string): PatientRef["sex"] => (FEMALE.has(name.split(" ")[0]) ? "female" : "male");
const INSURER_PREFIX: Record<string, string> = { "Jubilee Health": "JHI", AAR: "AAR", "UAP Old Mutual": "UAP", Prudential: "PRU", Sanlam: "SAN", "ICEA LION": "ICL" };

const BASE_PATIENTS: Patient[] = (() => {
  const rand = seeded(701);
  const rows: Patient[] = [];
  for (let i = 0; i < 248; i++) {
    const name = personName(i, 3);
    const sex = sexOf(name);
    const group = weighted(rand, [["u5", 12], ["child", 14], ["adult", 60], ["older", 14]] as const);
    const age = group === "u5" ? between(rand, 0, 4) : group === "child" ? between(rand, 5, 17) : group === "adult" ? between(rand, 18, 59) : between(rand, 60, 88);
    const dob = new Date(Date.now() - (age * 365.25 + between(rand, 10, 350)) * DAY).toISOString().slice(0, 10);
    const registeredDays = i % 19 === 4 ? between(rand, 0, 8) : between(rand, 10, 1400);
    const payer = weighted(rand, [[CASH, 62], ...INSURERS.map((p) => [p, 38 / INSURERS.length] as const)]);
    const lastVisitDays = Math.min(registeredDays, weighted(rand, [[between(rand, 0, 30), 5], [between(rand, 31, 200), 4], [between(rand, 201, 700), 2]] as const));
    const kin = personName(i + 131, 11);
    rows.push({
      id: "",
      number: "",
      name,
      sex,
      date_of_birth: dob,
      age,
      phone_e164: age >= 16 && rand() < 0.94 ? ugPhone(rand) : null,
      district: weighted(rand, DISTRICTS.map((d, k) => [d, k < 3 ? 10 : 1] as const)),
      next_of_kin: { name: kin, relationship: age < 18 ? pick(rand, ["Parent", "Guardian"]) : pick(rand, RELATIONSHIPS), phone_e164: ugPhone(rand) },
      payer,
      insurance_number: payer === CASH ? null : `${INSURER_PREFIX[payer]}-${between(rand, 100000, 999999)}`,
      branch: siteFor(rand, 0.76),
      status: lastVisitDays > 365 ? "inactive" : "active",
      visits_count: lastVisitDays > 365 ? between(rand, 1, 4) : between(rand, 1, 26),
      last_visit_at: new Date(Date.now() - lastVisitDays * DAY - rand() * 8 * HOUR).toISOString(),
      registered_at: new Date(Date.now() - registeredDays * DAY - rand() * 8 * HOUR).toISOString(),
    });
  }
  rows.sort((a, b) => a.registered_at.localeCompare(b.registered_at));
  rows.forEach((p, k) => {
    p.number = `KMC-${String(1021 + k * 3).padStart(6, "0")}`;
    p.id = `pat-${1021 + k * 3}`;
  });
  return rows.reverse();
})();

const toRef = (p: Patient): PatientRef => ({ id: p.id, number: p.number, name: p.name, sex: p.sex, age: p.age });
const REFS = BASE_PATIENTS.map(toRef);
const POOLS = {
  any: REFS,
  adults: REFS.filter((p) => p.age >= 18),
  men: REFS.filter((p) => p.sex === "male" && p.age >= 18),
  women: REFS.filter((p) => p.sex === "female" && p.age >= 18),
  mothers: REFS.filter((p) => p.sex === "female" && p.age >= 18 && p.age <= 45),
  children: REFS.filter((p) => p.age < 13),
};
function patientFor(rand: Rand, clinic?: string): PatientRef {
  if (clinic === "Antenatal" || clinic === "Maternity") return pick(rand, POOLS.mothers);
  if (clinic === "Child health" || clinic === "Paediatrics") return pick(rand, POOLS.children);
  if (clinic === "Medical clinic" || clinic === "HIV care") return pick(rand, POOLS.adults);
  return pick(rand, POOLS.any);
}

const patients = perOrg<Patient>((orgId) => (orgId === KIJANI_ID ? [...BASE_PATIENTS] : undefined));

/** Finds a registered patient by number or full name (case-insensitive). */
function findPatient(orgId: string, text: unknown): PatientRef | null {
  const q = str(text).toLowerCase();
  if (!q) return null;
  const list = patients(orgId) ?? [];
  const hit = list.find((p) => p.number.toLowerCase() === q) ?? list.find((p) => p.name.toLowerCase() === q);
  return hit ? toRef(hit) : null;
}
const unknownPatient = () => invalid("patient", "No patient matches this name or number. Register the patient first.", "not_found");

const PATIENT_AGE_GROUP = (p: Patient) => (p.age < 5 ? "under_5" : p.age < 18 ? "5_17" : p.age < 60 ? "18_59" : "60_plus");

const patientResource: MockResource<Patient> = {
  endpoint: "/healthcare/patients/",
  module: "healthcare.patients",
  permission: "healthcare.patient.read",
  createPermission: "healthcare.patient.create",
  data: patients,
  search: (p) => [p.name, p.number, p.phone_e164, p.insurance_number, p.next_of_kin?.name],
  filters: {
    sex: (p) => p.sex,
    age_group: PATIENT_AGE_GROUP,
    payer: (p) => p.payer,
    payer_type: (p) => (p.payer === CASH ? "cash" : "insurance"),
    status: (p) => p.status,
  },
  sort: {
    name: (p) => p.name,
    number: (p) => p.number,
    age: (p) => p.age,
    last_visit_at: (p) => p.last_visit_at,
    registered_at: (p) => p.registered_at,
  },
  branch: (p) => p.branch?.id,
  summary: (rows) => {
    const monthStart = `${today().slice(0, 8)}01`;
    const insured = rows.filter((p) => p.payer !== CASH).length;
    return {
      total: rows.length,
      active: rows.filter((p) => p.status === "active").length,
      new_this_month: rows.filter((p) => kampalaDay(p.registered_at) >= monthStart).length,
      seen_30d: rows.filter((p) => p.last_visit_at && Date.now() - new Date(p.last_visit_at).getTime() <= 30 * DAY).length,
      insured_percent: rows.length ? (insured / rows.length) * 100 : 0,
      insured,
    };
  },
  create: (input, ctx) => {
    const list = patients(ctx.orgId) ?? [];
    const name = str(input.name).replace(/\s+/g, " ");
    if (name.split(" ").length < 2) return invalid("name", "Enter the patient's first and last name.");
    const dob = str(input.date_of_birth);
    const born = kampalaInput(dob);
    if (Number.isNaN(born.getTime()) || born.getTime() > Date.now()) return invalid("date_of_birth", "Enter a date of birth that is not in the future.");
    const age = Math.floor((Date.now() - born.getTime()) / (365.25 * DAY));
    if (age > 120) return invalid("date_of_birth", "Check the year of birth.");
    const payer = str(input.payer) || CASH;
    if (payer !== CASH && !str(input.insurance_number)) return invalid("insurance_number", `Enter the ${payer} membership number.`, "required");
    const dup = list.find((p) => p.name.toLowerCase() === name.toLowerCase() && p.date_of_birth === dob);
    if (dup) return invalid("name", `This patient is already registered as ${dup.number}.`, "unique");
    const max = Math.max(...list.map((p) => Number(p.number.slice(4))));
    const number = `KMC-${String(max + 3).padStart(6, "0")}`;
    const kinName = str(input.next_of_kin_name);
    return {
      record: {
        id: `pat-${max + 3}`,
        number,
        name,
        sex: input.sex === "male" ? "male" : "female",
        date_of_birth: dob,
        age,
        phone_e164: str(input.phone_e164) || null,
        district: str(input.district) || "Kampala",
        next_of_kin: kinName ? { name: kinName, relationship: str(input.next_of_kin_relationship) || "Relative", phone_e164: str(input.next_of_kin_phone) || null } : null,
        payer,
        insurance_number: payer === CASH ? null : str(input.insurance_number),
        branch: branchFrom(ctx, input.branch_id),
        status: "active",
        visits_count: 0,
        last_visit_at: null,
        registered_at: new Date().toISOString(),
      },
    };
  },
};

// ─── Appointments ──────────────────────────────────────────────────────────

const CLINIC_WEIGHTS: (readonly [Clinic, number])[] = [
  ["General OPD", 30],
  ["Antenatal", 14],
  ["Child health", 12],
  ["Medical clinic", 16],
  ["Surgical clinic", 5],
  ["Dental", 8],
  ["Eye", 6],
  ["HIV care", 9],
];

const appointments = perOrg<Appointment>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(702);
  const rows: Appointment[] = [];
  let seq = 0;
  for (let off = -30; off <= 21; off++) {
    const weekday = new Date(`${shiftDay(today(), off)}T00:00:00Z`).getUTCDay();
    if (weekday === 0) continue;
    for (const [branch, base] of [[NTINDA, off === 0 ? 26 : 5], [KANSANGA, off === 0 ? 9 : 2]] as const) {
      const count = weekday === 6 ? Math.ceil(base / 2) : base;
      for (let k = 0; k < count; k++) {
        const clinic = weighted(rand, CLINIC_WEIGHTS);
        const minutes = 8 * 60 + Math.round(((k + rand() * 0.6) * (8.5 * 60)) / count / 15) * 15;
        const startsAt = at(off, Math.floor(minutes / 60), minutes % 60);
        const t = new Date(startsAt).getTime() - Date.now();
        const status: Appointment["status"] =
          t < -45 * MIN
            ? weighted(rand, [["completed", 76], ["no_show", 12], ["cancelled", 12]] as const)
            : t < 0
              ? weighted(rand, [["in_progress", 2], ["checked_in", 2], ["completed", 1]] as const)
              : t < 60 * MIN
                ? weighted(rand, [["checked_in", 1], ["scheduled", 2]] as const)
                : weighted(rand, [["scheduled", 92], ["cancelled", 8]] as const);
        rows.push({
          id: `apt-${++seq}`,
          reference: `APT-${String(40210 + seq * 7)}`,
          patient: patientFor(rand, clinic),
          clinic,
          service: pick(rand, CLINIC_SERVICES[clinic]),
          clinician_name: pick(rand, CLINIC_STAFF[clinic]),
          starts_at: startsAt,
          duration_minutes: clinic === "Dental" || clinic === "Surgical clinic" ? 30 : pick(rand, [15, 20, 30]),
          status,
          branch,
          booked_at: new Date(new Date(startsAt).getTime() - between(rand, 1, 21) * DAY).toISOString(),
          notes: rand() < 0.15 ? pick(rand, ["Bring previous results", "Fasting blood sugar needed", "Needs an interpreter (Luganda)", "Wheelchair access"]) : null,
        });
      }
    }
  }
  return rows;
});

const whenOf = (iso: string) => {
  const d = kampalaDay(iso);
  const t = today();
  return d === t ? "today" : d > t ? "upcoming" : "past";
};

const appointmentResource: MockResource<Appointment> = {
  endpoint: "/healthcare/appointments/",
  module: "healthcare.scheduling",
  permission: "healthcare.appointment.view",
  createPermission: "healthcare.appointment.create",
  data: appointments,
  search: (a) => [a.patient.name, a.patient.number, a.reference, a.clinician_name, a.service],
  filters: {
    when: (a) => whenOf(a.starts_at),
    status: (a) => a.status,
    clinic: (a) => a.clinic,
  },
  sort: {
    starts_at: (a) => a.starts_at,
    patient: (a) => a.patient.name,
    clinic: (a) => a.clinic,
    clinician: (a) => a.clinician_name,
  },
  branch: (a) => a.branch.id,
  summary: (rows) => {
    const todays = rows.filter((a) => whenOf(a.starts_at) === "today");
    const week = Date.now() + 7 * DAY;
    const last30 = rows.filter((a) => isPast(a.starts_at) && Date.now() - new Date(a.starts_at).getTime() <= 30 * DAY);
    const attended = last30.filter((a) => a.status === "completed").length;
    const missed = last30.filter((a) => a.status === "no_show").length;
    return {
      today: todays.filter((a) => a.status !== "cancelled").length,
      today_completed: todays.filter((a) => a.status === "completed").length,
      checked_in: todays.filter((a) => a.status === "checked_in" || a.status === "in_progress").length,
      in_progress: todays.filter((a) => a.status === "in_progress").length,
      upcoming_7d: rows.filter((a) => a.status === "scheduled" && whenOf(a.starts_at) === "upcoming" && new Date(a.starts_at).getTime() <= week).length,
      no_show_rate: attended + missed ? (missed / (attended + missed)) * 100 : 0,
      no_shows_30d: missed,
    };
  },
  create: (input, ctx) => {
    const patient = findPatient(ctx.orgId, input.patient);
    if (!patient) return unknownPatient();
    const time = str(input.time);
    const [h, m] = time.split(":").map(Number);
    if (h < 7 || h > 18 || (h === 18 && m > 0)) return invalid("time", "Clinics run from 07:00 to 18:00.");
    const starts = kampalaInput(str(input.date), time);
    if (Number.isNaN(starts.getTime())) return invalid("date", "Enter a valid date.");
    if (starts.getTime() < Date.now()) return invalid("time", "Choose a time that has not passed.");
    const clinic = (str(input.clinic) || "General OPD") as Clinic;
    const clinician = str(input.clinician_name) || CLINIC_STAFF[clinic][0];
    const list = appointments(ctx.orgId) ?? [];
    if (list.some((a) => a.clinician_name === clinician && a.status !== "cancelled" && a.starts_at === starts.toISOString())) {
      return invalid("time", `${clinician} already has an appointment at this time.`, "conflict");
    }
    return {
      record: {
        id: newId("apt"),
        reference: `APT-${40210 + (list.length + 1) * 7}`,
        patient,
        clinic,
        service: str(input.service) || CLINIC_SERVICES[clinic][0],
        clinician_name: clinician,
        starts_at: starts.toISOString(),
        duration_minutes: Number(input.duration_minutes) || 20,
        status: "scheduled",
        branch: branchFrom(ctx, input.branch_id) ?? NTINDA,
        booked_at: new Date().toISOString(),
        notes: str(input.notes) || null,
      },
    };
  },
};

// ─── Outpatient visits (today's queue) ─────────────────────────────────────

const visits = perOrg<Visit>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(703);
  const rows: Visit[] = [];
  for (const [branch, count] of [[NTINDA, 92], [KANSANGA, 26]] as const) {
    for (let k = 0; k < count; k++) {
      const age = k < 9 ? between(rand, 2, 45) : between(rand, 5, 540);
      const arrived = ago(age);
      const clinic = weighted(rand, CLINIC_WEIGHTS.filter(([c]) => c !== "Surgical clinic"));
      const priority = weighted(rand, [["routine", 85], ["urgent", 12], ["emergency", 3]] as const);
      let status: Visit["status"] =
        age > 150
          ? weighted(rand, [["completed", 92], ["with_clinician", 8]] as const)
          : age > 60
            ? weighted(rand, [["completed", 45], ["with_clinician", 30], ["waiting", 25]] as const)
            : age > 20
              ? weighted(rand, [["triage", 25], ["waiting", 45], ["with_clinician", 30]] as const)
              : weighted(rand, [["waiting", 70], ["triage", 30]] as const);
      if (priority === "emergency" && (status === "waiting" || status === "triage")) status = "with_clinician";
      const seen = status === "with_clinician" || status === "completed";
      const wait = seen ? (priority === "emergency" ? between(rand, 0, 5) : between(rand, 8, Math.max(9, Math.min(age - 5, 95)))) : age;
      const seenAt = seen ? plus(arrived, wait) : null;
      const completedAt = status === "completed" && seenAt ? plus(seenAt, Math.min(between(rand, 10, 40), Math.max(1, minutesBetween(seenAt, new Date().toISOString())))) : null;
      rows.push({
        id: "",
        visit_number: "",
        patient: patientFor(rand, clinic),
        clinic,
        priority,
        status,
        arrived_at: arrived,
        seen_at: seenAt,
        completed_at: completedAt,
        wait_minutes: wait,
        clinician_name: seen ? pick(rand, CLINIC_STAFF[clinic]) : null,
        payer: rand() < 0.62 ? CASH : pick(rand, INSURERS),
        outcome: status === "completed" ? weighted(rand, [["sent_home", 86], ["admitted", 6], ["referred", 4], ["follow_up", 14]] as const) : null,
        branch,
      });
    }
  }
  rows.sort((a, b) => a.arrived_at.localeCompare(b.arrived_at));
  rows.forEach((v, k) => {
    v.id = `vis-${k + 1}`;
    v.visit_number = `OPD-${String(26400 + k)}`;
  });
  return rows;
});

const visitResource: MockResource<Visit> = {
  endpoint: "/healthcare/visits/",
  module: "healthcare.outpatient",
  permission: "healthcare.visit.view",
  createPermission: "healthcare.visit.create",
  data: visits,
  search: (v) => [v.patient.name, v.patient.number, v.visit_number, v.clinician_name],
  filters: {
    status: (v) => v.status,
    clinic: (v) => v.clinic,
    priority: (v) => v.priority,
  },
  sort: {
    arrived_at: (v) => v.arrived_at,
    patient: (v) => v.patient.name,
    // Live waits keep growing; seen patients keep the wait they had.
    wait_minutes: (v) => (v.seen_at ? v.wait_minutes : minutesBetween(v.arrived_at, new Date().toISOString())),
    priority: (v) => ({ emergency: 0, urgent: 1, routine: 2 })[v.priority],
  },
  branch: (v) => v.branch.id,
  summary: (rows) => {
    const seen = rows.filter((v) => v.seen_at);
    const queue = rows.filter((v) => v.status === "waiting" || v.status === "triage");
    const now = new Date().toISOString();
    return {
      arrived_today: rows.length,
      waiting_now: queue.length,
      urgent_waiting: queue.filter((v) => v.priority !== "routine").length,
      longest_wait: queue.reduce((m, v) => Math.max(m, minutesBetween(v.arrived_at, now)), 0),
      with_clinician: rows.filter((v) => v.status === "with_clinician").length,
      seen_today: rows.filter((v) => v.status === "completed").length,
      average_wait: seen.length ? Math.round(seen.reduce((s, v) => s + v.wait_minutes, 0) / seen.length) : null,
    };
  },
  create: (input, ctx) => {
    const patient = findPatient(ctx.orgId, input.patient);
    if (!patient) return unknownPatient();
    const list = visits(ctx.orgId) ?? [];
    const open = list.find((v) => v.patient.id === patient.id && v.status !== "completed");
    if (open) return invalid("patient", `${patient.name} is already in the queue (${open.visit_number}).`, "conflict");
    const registered = (patients(ctx.orgId) ?? []).find((p) => p.id === patient.id);
    return {
      record: {
        id: newId("vis"),
        visit_number: `OPD-${26400 + list.length}`,
        patient,
        clinic: (str(input.clinic) || "General OPD") as Clinic,
        priority: input.priority === "urgent" || input.priority === "emergency" ? input.priority : "routine",
        status: "waiting",
        arrived_at: new Date().toISOString(),
        seen_at: null,
        completed_at: null,
        wait_minutes: 0,
        clinician_name: null,
        payer: str(input.payer) || registered?.payer || CASH,
        outcome: null,
        branch: branchFrom(ctx, input.branch_id) ?? NTINDA,
      },
    };
  },
};

// ─── Inpatients (admissions) ───────────────────────────────────────────────

const WARD_SITE = (w: (typeof WARDS)[number]) => KIJANI_BRANCHES[w.branch];
/** Beds in use today; Ntinda matches the overview dashboard. */
const OCCUPIED: Record<string, number> = { "ward-ntd-mm": 18, "ward-ntd-fm": 15, "ward-ntd-mat": 11, "ward-ntd-paed": 7, "ward-ksg-gen": 9, "ward-ksg-mat": 5 };
const DAILY_RATE: Record<string, number> = { male_medical: 180_000, female_medical: 180_000, maternity: 150_000, paediatric: 120_000, general: 140_000 };
const WARD_CLINICIANS: Record<string, readonly string[]> = {
  male_medical: ["Dr. Joseph Kizza", "Dr. Brian Ouma"],
  female_medical: ["Dr. Joseph Kizza", "Dr. Brian Ouma"],
  maternity: ["Dr. Sarah Namusoke", "Midwife Esther Nakimuli"],
  paediatric: ["Dr. Sarah Namusoke"],
  general: ["Dr. Brian Ouma", "CO Patrick Ocen"],
};
const wardPool = (kind: string) =>
  kind === "male_medical" ? POOLS.men : kind === "female_medical" ? POOLS.women : kind === "maternity" ? POOLS.mothers : kind === "paediatric" ? POOLS.children : POOLS.adults;

const losDays = (a: Pick<Admission, "admitted_at" | "discharged_at">) =>
  Math.max(1, Math.ceil(((a.discharged_at ? new Date(a.discharged_at).getTime() : Date.now()) - new Date(a.admitted_at).getTime()) / DAY));

const admissions = perOrg<Admission>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(704);
  const rows: Admission[] = [];
  const used = new Set<string>();
  const freshPatient = (kind: string) => {
    const pool = shuffle(rand, wardPool(kind));
    const p = pool.find((x) => !used.has(x.id)) ?? pool[0];
    used.add(p.id);
    return p;
  };
  // In the ward now.
  for (const w of WARDS) {
    const beds = shuffle(rand, Array.from({ length: w.beds }, (_, i) => i + 1));
    for (let k = 0; k < OCCUPIED[w.id]; k++) {
      const today_ = w.branch === 0 && (k === 0 || (k === 1 && (w.kind === "male_medical" || w.kind === "female_medical")));
      const awaiting = w.branch === 0 && ((w.kind === "male_medical" && k === 2) || (w.kind === "female_medical" && k === 3) || (w.kind === "maternity" && k === 1));
      const admittedAt = today_ ? ago(between(rand, 30, 400)) : new Date(Date.now() - between(rand, 1, w.kind === "maternity" ? 3 : 9) * DAY - rand() * 10 * HOUR).toISOString();
      rows.push({
        id: "",
        admission_number: "",
        patient: freshPatient(w.kind),
        ward: { id: w.id, name: w.name },
        bed: `Bed ${beds[k]}`,
        admitted_at: admittedAt,
        discharged_at: null,
        status: awaiting ? "awaiting_discharge" : "admitted",
        clinician_name: pick(rand, WARD_CLINICIANS[w.kind]),
        payer: rand() < 0.6 ? CASH : pick(rand, INSURERS),
        bill_to_date: ugx(0),
        length_of_stay_days: 0,
        branch: WARD_SITE(w),
      });
    }
  }
  // Discharged in the last two months (four of them today at Ntinda).
  for (let k = 0; k < 150; k++) {
    const w = k < 4 ? WARDS[k] : weighted(rand, WARDS.map((x) => [x, x.branch === 0 ? 4 : 2] as const));
    const stay = between(rand, 1, w.kind === "maternity" ? 3 : 9);
    const dischargedAt = k < 4 ? ago(between(rand, 20, 240)) : new Date(Date.now() - between(rand, 1, 60) * DAY - rand() * 10 * HOUR).toISOString();
    rows.push({
      id: "",
      admission_number: "",
      patient: pick(rand, wardPool(w.kind)),
      ward: { id: w.id, name: w.name },
      bed: `Bed ${between(rand, 1, w.beds)}`,
      admitted_at: new Date(new Date(dischargedAt).getTime() - stay * DAY - rand() * 6 * HOUR).toISOString(),
      discharged_at: dischargedAt,
      status: k >= 4 && rand() < 0.06 ? "referred" : "discharged",
      clinician_name: pick(rand, WARD_CLINICIANS[w.kind]),
      payer: rand() < 0.6 ? CASH : pick(rand, INSURERS),
      bill_to_date: ugx(0),
      length_of_stay_days: 0,
      branch: WARD_SITE(w),
    });
  }
  rows.sort((a, b) => a.admitted_at.localeCompare(b.admitted_at));
  rows.forEach((a, k) => {
    const w = WARDS.find((x) => x.id === a.ward.id)!;
    a.id = `adm-${k + 1}`;
    a.admission_number = `IP-${String(3104 + k)}`;
    a.length_of_stay_days = losDays(a);
    a.bill_to_date = ugx(a.length_of_stay_days * DAILY_RATE[w.kind] + between(rand, 2, 30) * 10_000, 1000);
  });
  return rows;
});

const inWard = (a: Admission) => a.status === "admitted" || a.status === "awaiting_discharge";

const admissionResource: MockResource<Admission> = {
  endpoint: "/healthcare/admissions/",
  module: "healthcare.inpatient",
  permission: "healthcare.admission.view",
  createPermission: "healthcare.admission.create",
  data: admissions,
  search: (a) => [a.patient.name, a.patient.number, a.admission_number, a.ward.name, a.bed, a.clinician_name],
  filters: {
    view: (a) => [a.status, inWard(a) ? "current" : "past"],
    status: (a) => a.status,
    ward: (a) => a.ward.name,
    payer_type: (a) => (a.payer === CASH ? "cash" : "insurance"),
  },
  sort: {
    admitted_at: (a) => a.admitted_at,
    patient: (a) => a.patient.name,
    ward: (a) => `${a.ward.name} ${a.bed.padStart(8, "0")}`,
    length_of_stay: (a) => (inWard(a) ? losDays(a) : a.length_of_stay_days),
    bill_to_date: (a) => Number(a.bill_to_date.amount),
  },
  branch: (a) => a.branch.id,
  summary: (rows) => {
    const sites = new Set(rows.map((a) => a.branch.id));
    const wards = WARDS.filter((w) => sites.has(WARD_SITE(w).id)).map((w) => ({
      id: w.id,
      name: w.name,
      branch_name: WARD_SITE(w).name,
      beds: w.beds,
      occupied: rows.filter((a) => a.ward.id === w.id && inWard(a)).length,
    }));
    const current = rows.filter(inWard);
    const beds = wards.reduce((s, w) => s + w.beds, 0);
    const recent = rows.filter((a) => a.discharged_at && Date.now() - new Date(a.discharged_at).getTime() <= 30 * DAY);
    const t = today();
    return {
      admitted: current.length,
      awaiting_discharge: current.filter((a) => a.status === "awaiting_discharge").length,
      beds_total: beds,
      occupancy: beds ? (current.length / beds) * 100 : 0,
      admissions_today: rows.filter((a) => kampalaDay(a.admitted_at) === t).length,
      discharges_today: rows.filter((a) => a.discharged_at && kampalaDay(a.discharged_at) === t).length,
      average_stay: recent.length ? Math.round((recent.reduce((s, a) => s + a.length_of_stay_days, 0) / recent.length) * 10) / 10 : null,
      wards,
    };
  },
  create: (input, ctx) => {
    const patient = findPatient(ctx.orgId, input.patient);
    if (!patient) return unknownPatient();
    const list = admissions(ctx.orgId) ?? [];
    const current = list.find((a) => a.patient.id === patient.id && inWard(a));
    if (current) return invalid("patient", `${patient.name} is already admitted (${current.ward.name}, ${current.bed}).`, "conflict");
    const branch = branchFrom(ctx, input.branch_id) ?? NTINDA;
    const ward = WARDS.find((w) => w.name === str(input.ward) && WARD_SITE(w).id === branch.id);
    if (!ward) return invalid("ward", `${branch.name} has no ${str(input.ward).toLowerCase() || "such ward"}.`);
    const taken = new Set(list.filter((a) => a.ward.id === ward.id && inWard(a)).map((a) => a.bed.toLowerCase()));
    if (taken.size >= ward.beds) return invalid("ward", `${ward.name} at ${branch.name} has no free beds.`, "full");
    let bed = str(input.bed);
    if (bed && /^\d+$/.test(bed)) bed = `Bed ${bed}`;
    if (bed && taken.has(bed.toLowerCase())) return invalid("bed", `${bed} is occupied. Leave this empty to use the next free bed.`, "conflict");
    if (!bed) bed = `Bed ${Array.from({ length: ward.beds }, (_, i) => i + 1).find((n) => !taken.has(`bed ${n}`))}`;
    return {
      record: {
        id: newId("adm"),
        admission_number: `IP-${3104 + list.length}`,
        patient,
        ward: { id: ward.id, name: ward.name },
        bed,
        admitted_at: new Date().toISOString(),
        discharged_at: null,
        status: "admitted",
        clinician_name: str(input.clinician_name) || WARD_CLINICIANS[ward.kind][0],
        payer: str(input.payer) || CASH,
        bill_to_date: ugx(0),
        length_of_stay_days: 1,
        branch,
      },
    };
  },
};

// ─── Laboratory ────────────────────────────────────────────────────────────

const TEST_WEIGHTS = LAB_TESTS.map((t) => [t, ({ "Malaria RDT": 14, "Complete blood count": 10, "Urinalysis": 8, "Random blood sugar": 7, "HIV test": 5, "Blood smear for malaria": 4, "Pregnancy test": 4, "Stool analysis": 3, "Widal test": 3 } as Record<string, number>)[t.name] ?? 2] as const);

const labRequests = perOrg<LabRequest>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(705);
  const rows: LabRequest[] = [];
  for (let off = -6; off <= 0; off++) {
    for (const [branch, count] of [[NTINDA, off === 0 ? 40 : 26], [KANSANGA, off === 0 ? 12 : 7]] as const) {
      for (let k = 0; k < count; k++) {
        const requested = off === 0 ? ago(between(rand, 4, 520)) : at(off, between(rand, 7, 20), between(rand, 0, 59));
        if (!isPast(requested)) continue;
        const test = weighted(rand, TEST_WEIGHTS);
        const priority = weighted(rand, [["routine", 82], ["urgent", 18]] as const);
        const tat = test.turnaround * (priority === "urgent" ? 0.5 : 1) * 60;
        const due = plus(requested, tat);
        const elapsed = minutesBetween(requested, new Date().toISOString());
        let status: LabRequest["status"] =
          elapsed > tat * 1.5 + 30
            ? weighted(rand, [["result_ready", 95], ["cancelled", 3], ["in_progress", 2]] as const)
            : weighted(rand, [["awaiting_sample", 30], ["in_progress", 50], ["result_ready", 20]] as const);
        if (status === "awaiting_sample" && elapsed > 120) status = "in_progress";
        const collected = status === "awaiting_sample" || status === "cancelled" ? null : plus(requested, Math.min(between(rand, 5, 40), Math.max(1, elapsed - 1)));
        const took = Math.round(tat * (0.5 + rand() * 0.8));
        const resultAt = status === "result_ready" ? plus(requested, took < elapsed ? took : Math.max(1, Math.round(elapsed * (0.4 + rand() * 0.5)))) : null;
        rows.push({
          id: "",
          number: "",
          patient: patientFor(rand),
          test: test.name,
          sample: test.sample,
          priority,
          status,
          source: rand() < 0.82 ? "outpatient" : "inpatient",
          requested_at: requested,
          requested_by: pick(rand, CLINICIANS),
          sample_collected_at: collected,
          result_at: resultAt,
          due_at: due,
          overdue: (status === "awaiting_sample" || status === "in_progress") && isPast(due),
          price: ugx(test.price),
          branch,
        });
      }
    }
  }
  rows.sort((a, b) => a.requested_at.localeCompare(b.requested_at));
  rows.forEach((r, k) => {
    r.id = `lab-${k + 1}`;
    r.number = `LAB-${String(70300 + k)}`;
  });
  return rows;
});

const isPending = (r: LabRequest) => r.status === "awaiting_sample" || r.status === "in_progress";
const labOverdue = (r: LabRequest) => isPending(r) && isPast(r.due_at);

const labResource: MockResource<LabRequest> = {
  endpoint: "/healthcare/lab-requests/",
  module: "healthcare.laboratory",
  permission: "healthcare.lab_request.view",
  createPermission: "healthcare.lab_request.create",
  data: labRequests,
  search: (r) => [r.patient.name, r.patient.number, r.number, r.test, r.requested_by],
  filters: {
    queue: (r) => (labOverdue(r) ? [r.status, "overdue"] : r.status),
    status: (r) => r.status,
    priority: (r) => r.priority,
    source: (r) => r.source,
    test: (r) => r.test,
  },
  sort: {
    requested_at: (r) => r.requested_at,
    due_at: (r) => r.due_at,
    patient: (r) => r.patient.name,
    test: (r) => r.test,
  },
  branch: (r) => r.branch.id,
  summary: (rows) => {
    const t = today();
    const pending = rows.filter(isPending);
    const done = rows.filter((r) => r.result_at);
    return {
      pending: pending.length,
      awaiting_sample: pending.filter((r) => r.status === "awaiting_sample").length,
      urgent_pending: pending.filter((r) => r.priority === "urgent").length,
      overdue: pending.filter(labOverdue).length,
      ready_today: done.filter((r) => kampalaDay(r.result_at!) === t).length,
      requested_today: rows.filter((r) => kampalaDay(r.requested_at) === t).length,
      average_turnaround: done.length ? Math.round((done.reduce((s, r) => s + minutesBetween(r.requested_at, r.result_at!), 0) / done.length / 60) * 10) / 10 : null,
    };
  },
  create: (input, ctx) => {
    const patient = findPatient(ctx.orgId, input.patient);
    if (!patient) return unknownPatient();
    const test = LAB_TESTS.find((t) => t.name === input.test);
    if (!test) return invalid("test", "Choose a test from the list.");
    const list = labRequests(ctx.orgId) ?? [];
    if (list.some((r) => r.patient.id === patient.id && r.test === test.name && isPending(r))) {
      return invalid("test", `${patient.name} already has a ${test.name} request in progress.`, "duplicate");
    }
    const priority = input.priority === "urgent" ? "urgent" : "routine";
    const now = new Date().toISOString();
    return {
      record: {
        id: newId("lab"),
        number: `LAB-${70300 + list.length}`,
        patient,
        test: test.name,
        sample: test.sample,
        priority,
        status: "awaiting_sample",
        source: input.source === "inpatient" ? "inpatient" : "outpatient",
        requested_at: now,
        requested_by: str(input.requested_by) || CLINICIANS[0],
        sample_collected_at: null,
        result_at: null,
        due_at: plus(now, test.turnaround * (priority === "urgent" ? 30 : 60)),
        overdue: false,
        price: ugx(test.price),
        branch: branchFrom(ctx, input.branch_id) ?? NTINDA,
      },
    };
  },
};

// ─── Pharmacy (prescriptions) ──────────────────────────────────────────────

const DOSAGE: Record<string, [string, number]> = {
  "Artemether/Lumefantrine 20/120 mg": ["4 tablets twice a day for 3 days", 24],
  "Amoxicillin 500 mg": ["1 capsule 3 times a day for 5 days", 15],
  "Paracetamol 500 mg": ["2 tablets 3 times a day for 3 days", 18],
  "Metformin 500 mg": ["1 tablet twice a day for 30 days", 60],
  "Amlodipine 5 mg": ["1 tablet once a day for 30 days", 30],
  "ORS sachets": ["1 sachet after each loose stool", 6],
  "Zinc 20 mg": ["1 tablet once a day for 10 days", 10],
  "Ciprofloxacin 500 mg": ["1 tablet twice a day for 5 days", 10],
  "Metronidazole 400 mg": ["1 tablet 3 times a day for 5 days", 15],
  "Ferrous sulphate + folic acid": ["1 tablet once a day for 30 days", 30],
  "Ibuprofen 400 mg": ["1 tablet 3 times a day after meals for 3 days", 9],
  "Cotrimoxazole 960 mg": ["1 tablet once a day for 30 days", 30],
  "Salbutamol inhaler": ["2 puffs when needed", 1],
  "Omeprazole 20 mg": ["1 capsule once a day for 14 days", 14],
};
const DRUG_WEIGHTS = DRUGS.map((d, i) => [d, i < 4 ? 6 : 2] as const);
const PHARMACISTS = ["Pharm. Ivan Lubega", "Pharm. Doreen Akello", "Pharm. Henry Opio"];
const SHORT_STOCK = ["Amoxicillin 500 mg", "ORS sachets", "Salbutamol inhaler"];

const prescriptions = perOrg<Prescription>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(706);
  const rows: Prescription[] = [];
  for (let off = -9; off <= 0; off++) {
    for (const [branch, count] of [[NTINDA, off === 0 ? 30 : 18], [KANSANGA, off === 0 ? 8 : 5]] as const) {
      for (let k = 0; k < count; k++) {
        const prescribed = off === 0 ? ago(k < 10 ? between(rand, 3, 60) : between(rand, 30, 520)) : at(off, between(rand, 8, 19), between(rand, 0, 59));
        if (!isPast(prescribed)) continue;
        const drugs = shuffle(rand, DRUG_WEIGHTS.map(([d]) => d)).slice(0, weighted(rand, [[1, 4], [2, 5], [3, 2]] as const));
        if (rand() < 0.6) drugs[0] = weighted(rand, DRUG_WEIGHTS);
        const unique = [...new Map(drugs.map((d) => [d.name, d])).values()];
        const items = unique.map((d) => ({ drug: d.name, unit: d.unit, quantity: DOSAGE[d.name][1], dosage: DOSAGE[d.name][0] }));
        const elapsed = minutesBetween(prescribed, new Date().toISOString());
        const status: Prescription["status"] =
          elapsed < 60
            ? weighted(rand, [["to_dispense", 72], ["partially_dispensed", 8], ["dispensed", 20]] as const)
            : weighted(rand, [["dispensed", 91], ["partially_dispensed", 5], ["cancelled", 3], ["to_dispense", 1]] as const);
        const short = status === "partially_dispensed" ? (items.find((i) => SHORT_STOCK.includes(i.drug))?.drug ?? items[0].drug) : null;
        const total = items.reduce((s, i) => s + i.quantity * DRUGS.find((d) => d.name === i.drug)!.price, 0);
        rows.push({
          id: "",
          number: "",
          patient: patientFor(rand),
          items,
          prescribed_by: pick(rand, CLINICIANS),
          prescribed_at: prescribed,
          dispensed_at: status === "dispensed" || status === "partially_dispensed" ? plus(prescribed, Math.min(between(rand, 5, 45), Math.max(1, elapsed))) : null,
          dispensed_by: status === "dispensed" || status === "partially_dispensed" ? pick(rand, PHARMACISTS) : null,
          status,
          note: short ? `${short} out of stock. Patient advised to collect later.` : null,
          source: rand() < 0.8 ? "outpatient" : "inpatient",
          payer: rand() < 0.62 ? CASH : pick(rand, INSURERS),
          total: ugx(total, 100),
          branch,
        });
      }
    }
  }
  rows.sort((a, b) => a.prescribed_at.localeCompare(b.prescribed_at));
  rows.forEach((r, k) => {
    r.id = `rx-${k + 1}`;
    r.number = `RX-${String(51200 + k)}`;
  });
  return rows;
});

const prescriptionResource: MockResource<Prescription> = {
  endpoint: "/healthcare/prescriptions/",
  module: "healthcare.pharmacy",
  permission: "healthcare.dispensing.view",
  createPermission: "healthcare.dispensing.create",
  data: prescriptions,
  search: (r) => [r.patient.name, r.patient.number, r.number, r.prescribed_by, ...r.items.map((i) => i.drug)],
  filters: {
    status: (r) => r.status,
    source: (r) => r.source,
    payer_type: (r) => (r.payer === CASH ? "cash" : "insurance"),
  },
  sort: {
    prescribed_at: (r) => r.prescribed_at,
    patient: (r) => r.patient.name,
    total: (r) => Number(r.total.amount),
  },
  branch: (r) => r.branch.id,
  summary: (rows) => {
    const t = today();
    const dispensedToday = rows.filter((r) => r.dispensed_at && kampalaDay(r.dispensed_at) === t);
    const queue = rows.filter((r) => r.status === "to_dispense");
    const now = new Date().toISOString();
    return {
      to_dispense: queue.length,
      oldest_wait: queue.reduce((m, r) => Math.max(m, minutesBetween(r.prescribed_at, now)), 0),
      partially_dispensed: rows.filter((r) => r.status === "partially_dispensed").length,
      dispensed_today: dispensedToday.length,
      value_today: sumMoney(dispensedToday.map((r) => r.total)),
    };
  },
  create: (input, ctx) => {
    const patient = findPatient(ctx.orgId, input.patient);
    if (!patient) return unknownPatient();
    const drug = DRUGS.find((d) => d.name === input.drug);
    if (!drug) return invalid("drug", "Choose a drug from the list.");
    const quantity = Number(input.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) return invalid("quantity", "Enter a whole number of at least 1.");
    const list = prescriptions(ctx.orgId) ?? [];
    return {
      record: {
        id: newId("rx"),
        number: `RX-${51200 + list.length}`,
        patient,
        items: [{ drug: drug.name, unit: drug.unit, quantity, dosage: str(input.dosage) }],
        prescribed_by: str(input.prescribed_by) || CLINICIANS[0],
        prescribed_at: new Date().toISOString(),
        dispensed_at: null,
        dispensed_by: null,
        status: "to_dispense",
        note: str(input.notes) || null,
        source: input.source === "inpatient" ? "inpatient" : "outpatient",
        payer: str(input.payer) || CASH,
        total: ugx(quantity * drug.price, 100),
        branch: branchFrom(ctx, input.branch_id) ?? NTINDA,
      },
    };
  },
};

// ─── Imaging ───────────────────────────────────────────────────────────────

const RADIOLOGISTS = ["Dr. Henry Wasswa", "Dr. Juliet Nalwoga"];
/** Kansanga has X-ray and ultrasound only. */
const SITE_MODALITIES: Record<string, readonly string[]> = { [NTINDA.id]: ["xray", "ultrasound", "ct"], [KANSANGA.id]: ["xray", "ultrasound"] };

const imagingRequests = perOrg<ImagingRequest>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(707);
  const rows: ImagingRequest[] = [];
  for (let off = -13; off <= 2; off++) {
    for (const [branch, count] of [[NTINDA, off === 0 ? 11 : off > 0 ? 3 : 7], [KANSANGA, off > 0 ? 1 : 3]] as const) {
      for (let k = 0; k < count; k++) {
        const exams = IMAGING_EXAMS.filter((e) => SITE_MODALITIES[branch.id].includes(e.modality));
        const exam = weighted(rand, exams.map((e) => [e, e.modality === "ct" ? 1 : e.name === "Chest X-ray" || e.name === "Obstetric ultrasound" ? 5 : 3] as const));
        const priority = weighted(rand, [["routine", 80], ["urgent", 20]] as const);
        let requested: string;
        let scheduled: string | null = null;
        let status: ImagingRequest["status"];
        if (off > 0) {
          requested = ago(between(rand, 60, 2000));
          scheduled = at(off, between(rand, 8, 15), pick(rand, [0, 30]));
          status = "scheduled";
        } else {
          requested = off === 0 ? ago(between(rand, 10, 480)) : at(off, between(rand, 8, 18), between(rand, 0, 59));
          if (!isPast(requested)) continue;
          status =
            off === 0
              ? weighted(rand, [["requested", 30], ["scheduled", 20], ["done", 28], ["reported", 22]] as const)
              : weighted(rand, [["reported", 86], ["done", off > -3 ? 8 : 1], ["cancelled", 6]] as const);
          if (status === "scheduled") scheduled = at(0, between(rand, 13, 17), pick(rand, [0, 30]));
        }
        const elapsed = minutesBetween(requested, new Date().toISOString());
        // Durations that would run past now are scaled into the time that has actually passed.
        const within = (want: number, available: number) => (want < available ? want : Math.max(1, Math.round(available * (0.3 + rand() * 0.5))));
        const doneAt = status === "done" || status === "reported" ? plus(requested, within(between(rand, 20, 180), elapsed)) : null;
        const reportedAt = status === "reported" && doneAt ? plus(doneAt, within(between(rand, 30, 360), minutesBetween(doneAt, new Date().toISOString()))) : null;
        rows.push({
          id: "",
          number: "",
          patient: patientFor(rand, exam.name === "Obstetric ultrasound" ? "Antenatal" : undefined),
          examination: exam.name,
          modality: exam.modality,
          priority,
          status,
          requested_at: requested,
          requested_by: pick(rand, CLINICIANS),
          scheduled_at: scheduled,
          done_at: doneAt,
          reported_at: reportedAt,
          reported_by: reportedAt ? pick(rand, RADIOLOGISTS) : null,
          price: ugx(exam.price),
          branch,
        });
      }
    }
  }
  rows.sort((a, b) => a.requested_at.localeCompare(b.requested_at));
  rows.forEach((r, k) => {
    r.id = `img-${k + 1}`;
    r.number = `IMG-${String(8800 + k)}`;
  });
  return rows;
});

const imagingResource: MockResource<ImagingRequest> = {
  endpoint: "/healthcare/imaging-requests/",
  module: "healthcare.imaging",
  permission: "healthcare.imaging.view",
  createPermission: "healthcare.imaging.create",
  data: imagingRequests,
  search: (r) => [r.patient.name, r.patient.number, r.number, r.examination, r.requested_by],
  filters: {
    status: (r) => r.status,
    modality: (r) => r.modality,
    priority: (r) => r.priority,
  },
  sort: {
    requested_at: (r) => r.requested_at,
    scheduled_at: (r) => r.scheduled_at,
    patient: (r) => r.patient.name,
    examination: (r) => r.examination,
  },
  branch: (r) => r.branch.id,
  summary: (rows) => {
    const t = today();
    const reported = rows.filter((r) => r.reported_at && r.done_at);
    return {
      waiting: rows.filter((r) => r.status === "requested" || r.status === "scheduled").length,
      scheduled: rows.filter((r) => r.status === "scheduled").length,
      urgent_waiting: rows.filter((r) => (r.status === "requested" || r.status === "scheduled") && r.priority === "urgent").length,
      done_today: rows.filter((r) => r.done_at && kampalaDay(r.done_at) === t).length,
      to_report: rows.filter((r) => r.status === "done").length,
      average_report_hours: reported.length ? Math.round((reported.reduce((s, r) => s + minutesBetween(r.done_at!, r.reported_at!), 0) / reported.length / 60) * 10) / 10 : null,
    };
  },
  create: (input, ctx) => {
    const patient = findPatient(ctx.orgId, input.patient);
    if (!patient) return unknownPatient();
    const exam = IMAGING_EXAMS.find((e) => e.name === input.examination);
    if (!exam) return invalid("examination", "Choose an examination from the list.");
    const branch = branchFrom(ctx, input.branch_id) ?? NTINDA;
    if (!(SITE_MODALITIES[branch.id] ?? []).includes(exam.modality)) return invalid("examination", `${branch.name} does not offer ${exam.modality === "ct" ? "CT scans" : "this examination"}.`, "unavailable");
    let scheduled: string | null = null;
    if (str(input.scheduled_at)) {
      const d = new Date(`${str(input.scheduled_at)}:00+03:00`);
      if (Number.isNaN(d.getTime()) || d.getTime() < Date.now()) return invalid("scheduled_at", "Choose a time that has not passed.");
      scheduled = d.toISOString();
    }
    const list = imagingRequests(ctx.orgId) ?? [];
    return {
      record: {
        id: newId("img"),
        number: `IMG-${8800 + list.length}`,
        patient,
        examination: exam.name,
        modality: exam.modality,
        priority: input.priority === "urgent" ? "urgent" : "routine",
        status: scheduled ? "scheduled" : "requested",
        requested_at: new Date().toISOString(),
        requested_by: str(input.requested_by) || CLINICIANS[0],
        scheduled_at: scheduled,
        done_at: null,
        reported_at: null,
        reported_by: null,
        price: ugx(exam.price),
        branch,
      },
    };
  },
};

// ─── Patient billing ───────────────────────────────────────────────────────

const SERVICE_PRICES: Record<Bill["service"], [number, number]> = {
  "Outpatient visit": [20_000, 80_000],
  Laboratory: [10_000, 120_000],
  Pharmacy: [5_000, 90_000],
  Imaging: [35_000, 400_000],
  "Inpatient stay": [300_000, 2_400_000],
  Dental: [40_000, 250_000],
  Maternity: [250_000, 1_200_000],
};
const SERVICE_WEIGHTS = [["Outpatient visit", 38], ["Laboratory", 20], ["Pharmacy", 20], ["Imaging", 7], ["Inpatient stay", 6], ["Dental", 5], ["Maternity", 4]] as const;

const bills = perOrg<Bill>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(708);
  const rows: Bill[] = [];
  for (let off = -29; off <= 0; off++) {
    for (const [branch, count] of [[NTINDA, off === 0 ? 30 : 7], [KANSANGA, off === 0 ? 8 : 2]] as const) {
      for (let k = 0; k < count; k++) {
        const created = off === 0 ? ago(between(rand, 5, 540)) : at(off, between(rand, 8, 19), between(rand, 0, 59));
        if (!isPast(created)) continue;
        const service = weighted(rand, SERVICE_WEIGHTS);
        const [lo, hi] = SERVICE_PRICES[service];
        const total = Number(ugx(between(rand, lo, hi), 1000).amount);
        const payer = rand() < 0.6 ? CASH : pick(rand, INSURERS);
        let status: Bill["status"];
        let paid = 0;
        let method: Bill["payment_method"] = null;
        if (payer === CASH) {
          status = off === 0 ? weighted(rand, [["paid", 70], ["partially_paid", 10], ["unpaid", 20]] as const) : weighted(rand, [["paid", 86], ["partially_paid", 8], ["unpaid", 6]] as const);
          paid = status === "paid" ? total : status === "partially_paid" ? Number(ugx(total * (0.3 + rand() * 0.4), 1000).amount) : 0;
          if (paid) method = weighted(rand, [["mobile_money", 46], ["cash", 44], ["card", 10]] as const);
        } else {
          status = off > -3 ? "claim_ready" : weighted(rand, [["claim_ready", 10], ["claim_submitted", 35], ["paid", 55]] as const);
          if (status === "paid") {
            paid = total;
            method = "insurance";
          }
        }
        rows.push({
          id: "",
          number: "",
          patient: patientFor(rand, service === "Maternity" ? "Antenatal" : undefined),
          service,
          payer,
          created_at: created,
          total: ugx(total),
          paid: ugx(paid),
          balance: ugx(total - paid),
          status,
          payment_method: method,
          last_payment_at: paid ? plus(created, method === "insurance" ? between(rand, 3, 20) * 24 * 60 : between(rand, 2, 30)) : null,
          branch,
        });
      }
    }
  }
  rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
  rows.forEach((r, k) => {
    r.id = `bill-${k + 1}`;
    r.number = `INV-${String(18240 + k)}`;
    if (r.last_payment_at && !isPast(r.last_payment_at)) r.last_payment_at = new Date().toISOString();
  });
  return rows;
});

const outstanding = (b: Bill) => b.status === "unpaid" || b.status === "partially_paid";

const billResource: MockResource<Bill> = {
  endpoint: "/healthcare/bills/",
  module: "healthcare.billing",
  permission: "healthcare.billing.view",
  createPermission: "healthcare.billing.create",
  data: bills,
  search: (b) => [b.patient.name, b.patient.number, b.number, b.payer],
  filters: {
    view: (b) => (outstanding(b) ? [b.status, "outstanding"] : b.status),
    status: (b) => b.status,
    payer: (b) => b.payer,
    payment_method: (b) => b.payment_method,
    service: (b) => b.service,
  },
  sort: {
    created_at: (b) => b.created_at,
    patient: (b) => b.patient.name,
    total: (b) => Number(b.total.amount),
    balance: (b) => Number(b.balance.amount),
  },
  branch: (b) => b.branch.id,
  summary: (rows) => {
    const t = today();
    const last30 = rows.filter((b) => b.last_payment_at && Date.now() - new Date(b.last_payment_at).getTime() <= 30 * DAY);
    const byMethod = (m: NonNullable<Bill["payment_method"]>) => Number(sumMoney(last30.filter((b) => b.payment_method === m).map((b) => b.paid)).amount);
    const collected30 = last30.reduce((s, b) => s + Number(b.paid.amount), 0);
    const owing = rows.filter((b) => b.balance.amount !== "0" && b.status !== "paid");
    const claims = rows.filter((b) => b.status === "claim_ready");
    const insurerTotals = new Map<string, number>();
    for (const b of owing) insurerTotals.set(b.payer, (insurerTotals.get(b.payer) ?? 0) + Number(b.balance.amount));
    return {
      collected_today: sumMoney(rows.filter((b) => b.last_payment_at && kampalaDay(b.last_payment_at) === t && b.payment_method !== "insurance").map((b) => b.paid)),
      bills_today: rows.filter((b) => kampalaDay(b.created_at) === t).length,
      outstanding: sumMoney(owing.map((b) => b.balance)),
      outstanding_count: owing.length,
      claims_ready: claims.length,
      claims_ready_value: sumMoney(claims.map((b) => b.balance)),
      mobile_money_share: collected30 ? (byMethod("mobile_money") / collected30) * 100 : 0,
      collected_30d: { amount: String(collected30), currency: "UGX" },
      by_method: [
        { key: "mobile_money", label: "Mobile money", value: byMethod("mobile_money") },
        { key: "cash", label: "Cash", value: byMethod("cash") },
        { key: "insurance", label: "Insurance", value: byMethod("insurance") },
        { key: "card", label: "Card", value: byMethod("card") },
      ],
      owed_by_payer: [...insurerTotals.entries()].sort((a, b) => b[1] - a[1]).map(([payer, amount]) => ({ payer, amount: { amount: String(amount), currency: "UGX" } })),
    };
  },
  create: (input, ctx) => {
    const patient = findPatient(ctx.orgId, input.patient);
    if (!patient) return unknownPatient();
    const total = money(input.amount);
    if (total <= 0) return invalid("amount", "Enter an amount greater than zero.");
    const paid = money(input.amount_paid);
    if (paid > total) return invalid("amount_paid", "The amount paid cannot be more than the bill.");
    if (paid > 0 && !str(input.payment_method)) return invalid("payment_method", "Choose how the patient paid.", "required");
    const payer = str(input.payer) || CASH;
    const status: Bill["status"] = paid >= total ? "paid" : payer !== CASH ? "claim_ready" : paid > 0 ? "partially_paid" : "unpaid";
    const list = bills(ctx.orgId) ?? [];
    const now = new Date().toISOString();
    return {
      record: {
        id: newId("bill"),
        number: `INV-${18240 + list.length}`,
        patient,
        service: (str(input.service) || "Outpatient visit") as Bill["service"],
        payer,
        created_at: now,
        total: ugx(total, 1),
        paid: ugx(paid, 1),
        balance: ugx(total - paid, 1),
        status,
        payment_method: paid > 0 ? (input.payment_method as Bill["payment_method"]) : null,
        last_payment_at: paid > 0 ? now : null,
        branch: branchFrom(ctx, input.branch_id) ?? NTINDA,
      },
    };
  },
};

// ─── Staff rota (shifts) ───────────────────────────────────────────────────

type Slot = [department: string, role: StaffRole, shift: ShiftKind];
const NTINDA_SLOTS: Slot[] = [
  ["Outpatients", "Doctor", "day"],
  ["Outpatients", "Clinical officer", "day"],
  ["Outpatients", "Nurse", "day"],
  ["Outpatients", "Nurse", "day"],
  ["Outpatients", "Clinical officer", "evening"],
  ["Outpatients", "Nurse", "evening"],
  ["Outpatients", "Clinical officer", "night"],
  ["Male medical ward", "Nurse", "day"],
  ["Male medical ward", "Nurse", "evening"],
  ["Male medical ward", "Nurse", "night"],
  ["Female medical ward", "Nurse", "day"],
  ["Female medical ward", "Nurse", "evening"],
  ["Female medical ward", "Nurse", "night"],
  ["Maternity", "Midwife", "day"],
  ["Maternity", "Midwife", "day"],
  ["Maternity", "Midwife", "evening"],
  ["Maternity", "Midwife", "night"],
  ["Paediatrics", "Nurse", "day"],
  ["Paediatrics", "Nurse", "night"],
  ["Laboratory", "Lab technician", "day"],
  ["Laboratory", "Lab technician", "day"],
  ["Laboratory", "Lab technician", "evening"],
  ["Laboratory", "Lab technician", "night"],
  ["Pharmacy", "Pharmacist", "day"],
  ["Pharmacy", "Pharmacist", "evening"],
  ["Imaging", "Radiographer", "day"],
  ["Reception", "Records officer", "day"],
  ["Reception", "Cashier", "day"],
  ["Reception", "Cashier", "evening"],
];
const KANSANGA_SLOTS: Slot[] = [
  ["Outpatients", "Clinical officer", "day"],
  ["Outpatients", "Nurse", "day"],
  ["Outpatients", "Nurse", "evening"],
  ["Outpatients", "Nurse", "night"],
  ["Maternity", "Midwife", "day"],
  ["Maternity", "Midwife", "night"],
  ["Laboratory", "Lab technician", "day"],
  ["Pharmacy", "Pharmacist", "day"],
  ["Reception", "Cashier", "day"],
];
const TEAM: Record<string, [StaffRole, number][]> = {
  [NTINDA.id]: [["Doctor", 3], ["Clinical officer", 5], ["Nurse", 15], ["Midwife", 6], ["Lab technician", 6], ["Pharmacist", 3], ["Radiographer", 2], ["Records officer", 2], ["Cashier", 3]],
  [KANSANGA.id]: [["Clinical officer", 2], ["Nurse", 5], ["Midwife", 3], ["Lab technician", 2], ["Pharmacist", 2], ["Cashier", 2]],
};

const shifts = perOrg<Shift>((orgId) => {
  if (orgId !== KIJANI_ID) return undefined;
  const rand = seeded(709);
  const rows: Shift[] = [];
  let n = 0;
  // Next Thursday's night shift on the female medical ward has no nurse yet (see the overview).
  const thursday = [1, 2, 3, 4, 5, 6, 7].find((o) => new Date(`${shiftDay(today(), o)}T00:00:00Z`).getUTCDay() === 4)!;
  for (const [branch, slots] of [[NTINDA, NTINDA_SLOTS], [KANSANGA, KANSANGA_SLOTS]] as const) {
    const staff: Record<string, string[]> = {};
    let idx = branch === NTINDA ? 0 : 60;
    for (const [role, count] of TEAM[branch.id]) staff[role] = Array.from({ length: count }, () => personName(idx++, 17));
    const cursor: Record<string, number> = {};
    for (let off = -7; off <= 13; off++) {
      const busy = new Set<string>();
      for (const [department, role, kind] of slots) {
        const team = staff[role];
        let name = team[(cursor[role] = ((cursor[role] ?? -1) + 1) % team.length)];
        for (let tries = 0; busy.has(name) && tries < team.length; tries++) name = team[(cursor[role] = (cursor[role] + 1) % team.length)];
        busy.add(name);
        const time = SHIFT_TIMES[kind];
        const [sh] = time.start.split(":").map(Number);
        const [eh] = time.end.split(":").map(Number);
        const starts = at(off, sh);
        const ends = at(kind === "night" ? off + 1 : off, eh);
        const forcedOpen = branch === NTINDA && off === thursday && department === "Female medical ward" && kind === "night";
        const open = forcedOpen || (off > 0 && rand() < 0.02);
        let status: Shift["status"];
        if (open) status = "open";
        else if (isPast(ends)) status = rand() < 0.015 ? "absent" : "completed";
        else if (isPast(starts)) status = "on_duty";
        else status = "scheduled";
        rows.push({
          id: `shf-${++n}`,
          staff_name: open ? null : name,
          role,
          department,
          date: shiftDay(today(), off),
          shift: kind,
          starts_at: starts,
          ends_at: ends,
          status,
          branch,
        });
      }
    }
  }
  return rows;
});

const shiftView = (s: Shift) => {
  const t = today();
  const views: string[] = [s.date === t ? "today" : s.date < t ? "past" : s.date <= shiftDay(t, 7) ? "next_7_days" : "later"];
  if (s.status === "open") views.push("open");
  return views;
};

const shiftResource: MockResource<Shift> = {
  endpoint: "/healthcare/shifts/",
  module: "healthcare.workforce",
  permission: "healthcare.rota.view",
  createPermission: "healthcare.rota.manage",
  data: shifts,
  search: (s) => [s.staff_name, s.role, s.department],
  filters: {
    view: shiftView,
    status: (s) => s.status,
    role: (s) => s.role,
    department: (s) => s.department,
    shift: (s) => s.shift,
  },
  sort: {
    starts_at: (s) => s.starts_at,
    staff_name: (s) => s.staff_name,
    role: (s) => s.role,
    department: (s) => s.department,
  },
  branch: (s) => s.branch.id,
  summary: (rows) => {
    const t = today();
    const fortnight = shiftDay(t, 14);
    return {
      on_duty: rows.filter((s) => s.status === "on_duty").length,
      shifts_today: rows.filter((s) => s.date === t).length,
      open: rows.filter((s) => s.status === "open" && s.date >= t && s.date <= fortnight).length,
      staff: new Set(rows.map((s) => s.staff_name).filter(Boolean)).size,
      absences_7d: rows.filter((s) => s.status === "absent" && s.date >= shiftDay(t, -7)).length,
    };
  },
  create: (input, ctx) => {
    const date = str(input.date);
    const kind = (str(input.shift) || "day") as ShiftKind;
    const time = SHIFT_TIMES[kind];
    if (!time) return invalid("shift", "Choose a shift.");
    const starts = kampalaInput(date, time.start);
    if (Number.isNaN(starts.getTime())) return invalid("date", "Enter a valid date.");
    if (date < today()) return invalid("date", "Choose today or a later date.");
    const name = str(input.staff_name).replace(/\s+/g, " ") || null;
    const list = shifts(ctx.orgId) ?? [];
    if (name) {
      const clash = list.find((s) => s.staff_name?.toLowerCase() === name.toLowerCase() && s.date === date);
      if (clash) return invalid("staff_name", `${clash.staff_name} already works the ${SHIFT_TIMES[clash.shift].label.toLowerCase()} shift on this day.`, "conflict");
    }
    const ends = kampalaInput(kind === "night" ? shiftDay(date, 1) : date, time.end);
    return {
      record: {
        id: newId("shf"),
        staff_name: name,
        role: (str(input.role) || "Nurse") as StaffRole,
        department: str(input.department) || "Outpatients",
        date,
        shift: kind,
        starts_at: starts.toISOString(),
        ends_at: ends.toISOString(),
        status: name ? "scheduled" : "open",
        branch: branchFrom(ctx, input.branch_id) ?? NTINDA,
      },
    };
  },
};

export const healthcareResources: MockResource[] = [
  patientResource,
  appointmentResource,
  visitResource,
  admissionResource,
  labResource,
  prescriptionResource,
  imagingResource,
  billResource,
  shiftResource,
];
