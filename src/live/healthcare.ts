/** Patients, consent forms and appointments. The server opens these only to owners and clinical roles signed in with two-step verification. */
import type { Appointment } from "@/features/healthcare/components/appointments-screen";
import type { ConsentForm } from "@/features/healthcare/consent";
import type { CareTeamMember, Patient, PatientInput, PatientRecord } from "@/features/healthcare/patients";
import type { PatientRef } from "@/features/healthcare/reference";
import type { CareCalendar, HealthcareOverview } from "@/features/overview/types";
import { ApiError } from "@/lib/api/errors";
import type { Paginated } from "@/types/api";
import type { ServerBranch } from "./organisation";
import { allowed } from "./people";
import { all, blankToNull, cursorPage, invalid, type LiveCall, type Route, toE164, withFieldNames } from "./shared";

interface ServerPatient {
  id: string;
  number: string;
  full_name: string;
  sex: PatientRef["sex"];
  date_of_birth: string | null;
  birth_year: number | null;
  branch: string;
  status: "active" | "archived" | "deceased";
  created_at: string;
  phone: string;
  email: string;
  next_of_kin_name: string;
  home_care: boolean;
  /** Only in the list. */
  last_visit_at?: string | null;
}

interface ServerPatientRecord extends ServerPatient {
  next_of_kin_relationship: string;
  next_of_kin_phone: string;
  address: string;
  preferred_language: string;
  allergies: string | null;
  has_clinical_info: boolean;
}

interface ServerAppointment {
  id: string;
  patient: string;
  patient_name: string;
  patient_number: string;
  branch: string;
  staff_name: string | null;
  kind: keyof typeof KINDS;
  status: Appointment["status"];
  starts_at: string;
  ends_at: string;
  reason?: string;
  created_at?: string;
}

const KINDS = { clinic: "Clinic visit", home_visit: "Home visit", bedside: "Bedside care", mobile_clinic: "Mobile clinic" } as const;

const DAY = 86_400_000;
type Cursor<T> = { next: string | null; results: T[] };

function ageOf(p: ServerPatient, today = new Date()): number | null {
  if (!p.date_of_birth) return p.birth_year ? today.getFullYear() - p.birth_year : null;
  const [year, month, day] = p.date_of_birth.split("-").map(Number);
  const hadBirthday = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

const branchNames = async (call: LiveCall) => new Map((await allowed(all<ServerBranch>(call, "/branches/"))).map((b) => [b.id, b.name]));

const toPatient = (p: ServerPatient & Partial<ServerPatientRecord>, branches: Map<string, string>): Patient => ({
  id: p.id,
  number: p.number,
  name: p.full_name,
  sex: p.sex,
  date_of_birth: p.date_of_birth,
  birth_year: p.birth_year,
  age: ageOf(p),
  phone_e164: blankToNull(p.phone),
  email: blankToNull(p.email),
  next_of_kin: p.next_of_kin_name ? { name: p.next_of_kin_name, relationship: p.next_of_kin_relationship ?? "", phone_e164: blankToNull(p.next_of_kin_phone) } : null,
  branch: { id: p.branch, name: branches.get(p.branch) ?? "—" },
  status: p.status === "archived" ? "inactive" : p.status,
  home_care: p.home_care,
  last_visit_at: p.last_visit_at ?? null,
  registered_at: p.created_at,
});

const toRecord = (p: ServerPatientRecord, branches: Map<string, string>): PatientRecord => ({
  ...toPatient(p, branches),
  address: p.address,
  preferred_language: p.preferred_language,
  clinical_info: p.allergies,
  has_clinical_info: p.has_clinical_info,
});

const patientPath = (call: LiveCall, rest = "") => `/patients/${encodeURIComponent(call.params[0])}/${rest}`;

async function listPatients(call: LiveCall): Promise<Paginated<Patient>> {
  const { search: term = "", ...query } = call.query;
  const phone = /^\+?[\d ()-]{9,}$/.test(term) ? toE164(term) : null;
  if (term.length === 1) return { count: 0, results: [], next: null, previous: null };
  const [page, branches] = await Promise.all([
    // Searches go in the request body, so names and numbers never end up in address logs.
    term
      ? call.raw<Paginated<ServerPatient>>("/patients/search/", { method: "POST", body: phone ? { phone } : { query: term }, query, organisationId: call.options.organisationId, signal: call.options.signal })
      : call.get<Paginated<ServerPatient>>("/patients/", query),
    branchNames(call),
  ]);
  return { ...page, results: page.results.map((p) => toPatient(p, branches)) };
}

const exportPatients = (call: LiveCall) => call.raw("/patients/export/", { method: "POST", body: call.body, query: call.query, organisationId: call.options.organisationId });

/** The server's name for each field of the forms. */
const FIELDS: Record<string, string> = {
  name: "full_name",
  sex: "sex",
  email: "email",
  address: "address",
  preferred_language: "preferred_language",
  next_of_kin_name: "next_of_kin_name",
  next_of_kin_relationship: "next_of_kin_relationship",
  branch_id: "branch",
  clinical_info: "allergies",
};
const FORM_NAMES = { ...Object.fromEntries(Object.entries(FIELDS).map(([form, server]) => [server, form])), phone: "phone_e164", birth_year: "date_of_birth" };

/** Only what was sent, so an edit leaves the rest alone. */
function toServer(input: PatientInput) {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) if (FIELDS[key]) body[FIELDS[key]] = value;
  if (input.phone_e164 !== undefined) body.phone = toE164(input.phone_e164);
  if (input.next_of_kin_phone !== undefined) body.next_of_kin_phone = toE164(input.next_of_kin_phone);
  // Four digits when only the age is known.
  if (input.date_of_birth?.length === 4) body.birth_year = Number(input.date_of_birth);
  else if (input.date_of_birth) body.date_of_birth = input.date_of_birth;
  if (input.status) body.status = input.status === "inactive" ? "archived" : input.status;
  return body;
}

async function updatePatient(call: LiveCall) {
  const [record, branches] = await Promise.all([
    withFieldNames(FORM_NAMES, call.send<ServerPatientRecord>("PATCH", patientPath(call), toServer(call.body as PatientInput))),
    branchNames(call),
  ]);
  return toRecord(record, branches);
}

const latestConsentForm = async (call: LiveCall): Promise<ConsentForm | null> => {
  const forms = await all<ConsentForm>(call, "/consent-forms/");
  return forms.sort((a, b) => b.version - a.version)[0] ?? null;
};

async function registerPatient(call: LiveCall) {
  const input = call.body as PatientInput;
  const form = await latestConsentForm(call);
  if (!form) {
    throw new ApiError({
      title: "Patient notice needed",
      status: 409,
      code: "consent_form_missing",
      detail: "The patient notice couldn't be loaded. Reload the page and try again.",
    });
  }
  const patient = await withFieldNames(
    { ...FORM_NAMES, guardian_name: "next_of_kin_name" },
    call.send<ServerPatientRecord>("POST", "/patients/", {
      ...toServer(input),
      consent: { form: form.id, granted: true, method: "verbal", given_by: input.guardian_name ? "guardian" : "patient", guardian_name: input.guardian_name ?? "" },
      // Repeating the request after a lost connection returns the same patient.
      client_reference: call.options.idempotencyKey,
    }),
  );
  return toRecord(patient, new Map());
}

const toAppointment = (a: ServerAppointment, branches: Map<string, string>): Appointment => ({
  id: a.id,
  reference: "",
  patient: { id: a.patient, number: a.patient_number, name: a.patient_name, sex: "unknown", age: null },
  clinic: KINDS[a.kind],
  service: a.reason ?? "",
  clinician_name: a.staff_name ?? "Not assigned",
  starts_at: a.starts_at,
  duration_minutes: Math.round((Date.parse(a.ends_at) - Date.parse(a.starts_at)) / 60_000),
  status: a.status,
  branch: { id: a.branch, name: branches.get(a.branch) ?? "—" },
  booked_at: a.created_at ?? "",
  notes: null,
});

/** The server answers for at most 62 days at a time. */
function windowFor(when: string | undefined) {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [from, to] =
    when === "today" ? [midnight, midnight + DAY] : when === "upcoming" ? [now.getTime(), midnight + 61 * DAY] : when === "past" ? [midnight - 60 * DAY, now.getTime()] : [midnight - 30 * DAY, midnight + 31 * DAY];
  return { start: new Date(from).toISOString(), end: new Date(to).toISOString() };
}

async function listAppointments(call: LiveCall) {
  const window = windowFor(call.query.when);
  const [page, branches] = await Promise.all([
    cursorPage(call, (query) => call.get<Cursor<ServerAppointment>>("/appointments/", { ...query, ...window, branch: call.query.branch })),
    branchNames(call),
  ]);
  return { ...page, results: page.results.map((a) => toAppointment(a, branches)) };
}

async function book(call: LiveCall, patient: string) {
  const b = call.body as Record<string, string | null>;
  const starts = new Date(`${b.date}T${b.time}`);
  const created = await withFieldNames(
    { branch: "branch_id", reason: "service", starts_at: "time", ends_at: "duration_minutes", kind: "kind" },
    call.send<ServerAppointment>("POST", "/appointments/", {
      patient,
      branch: b.branch_id,
      kind: b.kind,
      starts_at: starts.toISOString(),
      ends_at: new Date(starts.getTime() + Number(b.duration_minutes ?? 30) * 60_000).toISOString(),
      reason: b.service ?? "",
      client_reference: call.options.idempotencyKey,
    }),
  );
  return toAppointment(created, new Map());
}

async function bookAppointment(call: LiveCall) {
  const query = (call.body as { patient?: string }).patient ?? "";
  if (query.length < 2) invalid("patient", "Enter the patient's name or number.");
  const { results } = await call.send<Paginated<ServerPatient>>("POST", "/patients/search/", { query });
  if (!results.length) invalid("patient", "No registered patient matches. Register them first.");
  if (results.length > 1) invalid("patient", `Several patients match. Enter the number: ${results.slice(0, 4).map((p) => `${p.number} (${p.full_name})`).join(", ")}.`);
  return book(call, results[0].id);
}

async function patientAppointments(call: LiveCall): Promise<Appointment[]> {
  const [page, branches] = await Promise.all([
    cursorPage({ ...call, query: { page_size: "500" } }, (query) => call.get<Cursor<ServerAppointment>>("/appointments/", { ...query, patient: call.params[0] })),
    branchNames(call),
  ]);
  return page.results.map((a) => toAppointment(a, branches));
}

const documentPath = (call: LiveCall) => `/patients/${encodeURIComponent(call.params[0])}/documents/${encodeURIComponent(call.params[1])}/`;

// ─── Dashboard ──────────────────────────────────────────────────────────────

interface ServerOverview {
  business_date: string;
  patients: NonNullable<HealthcareOverview["patients"]>;
  appointments: HealthcareOverview["appointments"];
  visits_by_month: { month: string; count: number }[];
  services_this_month: HealthcareOverview["services_this_month"];
}

const isOpen = (a: ServerAppointment) => a.status === "scheduled" || a.status === "confirmed";

/** The next five bookings; null when the server wants two-step verification before showing names. */
async function nextAppointments(call: LiveCall): Promise<Pick<HealthcareOverview, "upcoming_appointments" | "names_need">> {
  try {
    const [page, branches] = await Promise.all([
      call.get<Cursor<ServerAppointment>>("/appointments/", { ...windowFor("upcoming"), branch: call.query.branch, page_size: 25 }),
      branchNames(call),
    ]);
    const upcoming_appointments = page.results
      .filter(isOpen)
      .slice(0, 5)
      .map((a) => ({ id: a.id, starts_at: a.starts_at, patient: { display_name: a.patient_name }, service: KINDS[a.kind], location: branches.get(a.branch) ?? "—" }));
    return { upcoming_appointments };
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 403) throw error;
    if (error.code === "mfa_required") return { upcoming_appointments: null, names_need: "app" };
    if (error.code === "email_code_required") return { upcoming_appointments: null, names_need: "email" };
    return { upcoming_appointments: [] };
  }
}

/** Blocks the server has no figures for stay null, so their cards don't appear. */
async function healthcareOverview(call: LiveCall): Promise<HealthcareOverview> {
  const [totals, upcoming] = await Promise.all([call.get<ServerOverview>("/healthcare/overview/", { branch: call.query.branch }), nextAppointments(call)]);
  const [year, month, day] = totals.business_date.split("-").map(Number);
  return {
    as_of: new Date().toISOString(),
    business_date: totals.business_date,
    patients: totals.patients,
    appointments: totals.appointments,
    visits_by_month: totals.visits_by_month.map(({ month: m, count }) => {
      const [y, n] = m.split("-").map(Number);
      const days = y === year && n === month ? day : new Date(y, n, 0).getDate();
      return { month: m, completed: count, capacity: null, average_per_day: Math.round((count / days) * 10) / 10 };
    }),
    services_this_month: totals.services_this_month,
    ...upcoming,
    home_care: null,
    professionals: null,
    outpatients: null,
    inpatients: null,
    laboratory: null,
    deliveries: null,
    billing: null,
    recent_events: null,
    metrics: null,
    tasks: [],
  };
}

async function careCalendar(call: LiveCall): Promise<CareCalendar> {
  const [year, month] = call.query.month.split("-").map(Number);
  const window = { start: new Date(year, month - 1, 1).toISOString(), end: new Date(year, month, 1).toISOString() };
  const { results } = await cursorPage({ ...call, query: { page_size: "1000" } }, (query) => call.get<Cursor<ServerAppointment>>("/appointments/", { ...query, ...window, branch: call.query.branch }));
  const days = new Map<string, CareCalendar["days"][number]["items"]>();
  for (const a of results) {
    if (a.status === "cancelled" || a.status === "no_show") continue;
    const date = new Intl.DateTimeFormat("en-CA").format(new Date(a.starts_at));
    days.set(date, [...(days.get(date) ?? []), { id: a.id, starts_at: a.starts_at, kind: a.kind === "home_visit" ? "home_visit" : "appointment", label: KINDS[a.kind], patient: { display_name: a.patient_name } }]);
  }
  return { month: call.query.month, days: [...days].map(([date, items]) => ({ date, items })) };
}

export const healthcareRoutes: Route[] = [
  ["GET", "/overview/healthcare/", healthcareOverview],
  ["GET", "/healthcare/calendar/", careCalendar],
  ["GET", "/healthcare/patients/", listPatients],
  ["POST", "/healthcare/patients/", registerPatient],
  // Fixed words come before :id, which would match them too.
  ["GET", "/healthcare/patients/counts/", (call) => call.get("/patients/counts/", call.query)],
  ["POST", "/healthcare/patients/export/", exportPatients],
  [
    "GET",
    "/healthcare/patients/:id/",
    async (call) => {
      const [record, branches] = await Promise.all([call.get<ServerPatientRecord>(patientPath(call)), branchNames(call)]);
      return toRecord(record, branches);
    },
  ],
  ["PATCH", "/healthcare/patients/:id/", updatePatient],
  ["GET", "/healthcare/patients/:id/activity/", (call) => call.get(patientPath(call, "activity/"))],
  ["GET", "/healthcare/patients/:id/appointments/", patientAppointments],
  ["POST", "/healthcare/patients/:id/appointments/", (call) => book(call, call.params[0])],
  ["GET", "/healthcare/patients/:id/care-team/", async (call) => (await call.get<Cursor<CareTeamMember>>(patientPath(call, "care-team/"))).results],
  ["POST", "/healthcare/patients/:id/care-team/", (call) => call.send("POST", patientPath(call, "care-team/"), call.body)],
  ["POST", "/healthcare/patients/:id/care-team/:id/end/", (call) => call.send("POST", patientPath(call, `care-team/${encodeURIComponent(call.params[1])}/end/`))],
  ["GET", "/healthcare/patients/:id/documents/", (call) => call.get(patientPath(call, "documents/"))],
  ["POST", "/healthcare/patients/:id/documents/", (call) => call.send("POST", patientPath(call, "documents/"), call.body)],
  ["GET", "/healthcare/patients/:id/documents/:id/", (call) => call.raw(documentPath(call), { organisationId: call.options.organisationId, file: true })],
  ["DELETE", "/healthcare/patients/:id/documents/:id/", (call) => call.send("DELETE", documentPath(call))],
  ["GET", "/healthcare/patient-draft/", (call) => call.get("/patient-draft/")],
  ["PUT", "/healthcare/patient-draft/", (call) => call.send("PUT", "/patient-draft/", call.body)],
  ["DELETE", "/healthcare/patient-draft/", (call) => call.send("DELETE", "/patient-draft/")],
  ["GET", "/healthcare/consent-form/", latestConsentForm],
  ["POST", "/healthcare/consent-form/", (call) => call.send("POST", "/consent-forms/", call.body)],
  ["GET", "/healthcare/appointments/", listAppointments],
  ["POST", "/healthcare/appointments/", bookAppointment],
  ...(["confirm", "complete", "no-show", "cancel"] as const).map(
    (action): Route => ["POST", `/healthcare/appointments/:id/${action}/`, (call) => call.send("POST", `/appointments/${call.params[0]}/${action}/`, action === "cancel" ? call.body : undefined)],
  ),
];
