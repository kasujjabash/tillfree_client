/** SAMPLE DATA: the patient profile, its documents, care team, history and drafts. Kept until the page reloads. */
import { ageFrom } from "@/components/forms/birth-date";
import type { Appointment } from "@/features/healthcare/components/appointments-screen";
import type { CareTeamMember, PatientActivity, PatientCounts, PatientDocument, PatientDraft, PatientInput, PatientRecord } from "@/features/healthcare/patients";
import { type BranchRef, CLINICIANS, type PatientRef } from "@/features/healthcare/reference";
import type { Member } from "@/features/memberships/types";

interface Extras {
  documents: (PatientDocument & { file: File })[];
  team: CareTeamMember[];
  changes: PatientActivity[];
}

const extras = new Map<string, Extras>();
const drafts = new Map<string, PatientDraft>();
const YOU = "You";

function extrasOf(p: PatientRecord): Extras {
  let found = extras.get(p.id);
  if (!found) {
    const first = Number(p.id.replace(/\D/g, "")) % CLINICIANS.length;
    const team = p.home_care ? [CLINICIANS[first], CLINICIANS[(first + 3) % CLINICIANS.length]] : [];
    found = { documents: [], changes: [], team: team.map((staff_name, i) => ({ id: `care-${p.id}-${i}`, staff_name, created_at: p.last_visit_at ?? p.registered_at })) };
    extras.set(p.id, found);
  }
  return found;
}

export interface PatientStore {
  appointments: Appointment[];
  members: Member[];
  branches: BranchRef[];
}

export const countPatients = (rows: PatientRecord[]): PatientCounts => ({
  all: rows.length,
  active: rows.filter((p) => p.status === "active").length,
  home_care: rows.filter((p) => p.home_care).length,
  inactive: rows.filter((p) => p.status !== "active").length,
});

export function patientsCsv(rows: PatientRecord[]) {
  const cells = rows.map((p) => [p.number, p.name, p.phone_e164 ?? "", p.email ?? "", p.date_of_birth ?? "", p.sex, p.branch?.name ?? "", p.registered_at.slice(0, 10), p.status]);
  const lines = [["Patient ID", "Name", "Phone", "Email", "Date of birth", "Gender", "Branch", "Registered", "Status"], ...cells];
  return { name: "patients.csv", content: lines.map((l) => l.map((c) => `"${c.replaceAll('"', '""')}"`).join(",")).join("\r\n") };
}

export function applyPatientInput(p: PatientRecord, input: PatientInput, branches: BranchRef[]) {
  if (input.name) p.name = input.name;
  if (input.sex) p.sex = input.sex as PatientRef["sex"];
  if (input.date_of_birth) {
    const yearOnly = input.date_of_birth.length === 4;
    p.date_of_birth = yearOnly ? null : input.date_of_birth;
    p.birth_year = yearOnly ? Number(input.date_of_birth) : null;
    p.age = ageFrom(input.date_of_birth);
  }
  if (input.phone_e164 !== undefined) p.phone_e164 = input.phone_e164 || null;
  if (input.email !== undefined) p.email = input.email || null;
  if (input.address !== undefined) p.address = input.address;
  if (input.preferred_language !== undefined) p.preferred_language = input.preferred_language;
  if (input.branch_id) p.branch = branches.find((b) => b.id === input.branch_id) ?? p.branch;
  if (input.status) p.status = input.status;
  if (input.clinical_info !== undefined) {
    p.clinical_info = input.clinical_info;
    p.has_clinical_info = Boolean(input.clinical_info);
  }
  const kin = p.next_of_kin ?? { name: "", relationship: "", phone_e164: null };
  p.next_of_kin = {
    name: input.next_of_kin_name ?? kin.name,
    relationship: input.next_of_kin_relationship ?? kin.relationship,
    phone_e164: input.next_of_kin_phone === undefined ? kin.phone_e164 : input.next_of_kin_phone || null,
  };
  if (!p.next_of_kin.name) p.next_of_kin = null;
}

export function handleDraft(method: string, body: unknown, orgId: string): PatientDraft | null {
  if (method === "PUT") drafts.set(orgId, { answers: (body as PatientDraft).answers, saved_at: new Date().toISOString() });
  if (method === "DELETE") drafts.delete(orgId);
  return drafts.get(orgId) ?? null;
}

function activityOf(p: PatientRecord, appointments: Appointment[]): PatientActivity[] {
  const { documents, team, changes } = extrasOf(p);
  return [
    { kind: "registered", at: p.registered_at, by: "Reception", detail: "" },
    { kind: "consent_given", at: p.registered_at, by: "Reception", detail: "" },
    ...appointments.flatMap((a) => [
      { kind: "appointment_booked", at: a.booked_at, by: "Reception", detail: a.service || a.clinic },
      ...(["completed", "cancelled", "no_show"].includes(a.status) ? [{ kind: `appointment_${a.status}`, at: a.starts_at, by: "", detail: a.service || a.clinic }] : []),
    ]),
    ...team.map((m) => ({ kind: "care_started", at: m.created_at, by: "", detail: m.staff_name })),
    ...documents.map((d) => ({ kind: "document_added", at: d.created_at, by: d.added_by, detail: d.name })),
    ...changes,
  ].sort((a, b) => b.at.localeCompare(a.at));
}

/** One part of a patient's record. `undefined` when there is no such part. */
export function handlePatientPart(p: PatientRecord, part: string, method: string, body: unknown, store: PatientStore, readsClinical: boolean): unknown {
  const mine = extrasOf(p);
  const now = new Date().toISOString();
  const appointments = store.appointments.filter((a) => a.patient.id === p.id);
  const shown = () => (readsClinical ? p : { ...p, clinical_info: null });
  const [name, id] = part.split("/");

  if (!name) {
    if (method === "PATCH") {
      const input = body as PatientInput;
      // Someone who can't read it only adds to it.
      if (input.clinical_info && !readsClinical) input.clinical_info = [p.clinical_info, input.clinical_info].filter(Boolean).join("\n");
      applyPatientInput(p, input, store.branches);
      mine.changes.push({ kind: "details_changed", at: now, by: YOU, detail: "" });
    }
    return shown();
  }
  if (name === "activity") return activityOf(p, appointments);
  if (name === "appointments") {
    if (method !== "POST") return appointments;
    const b = body as Record<string, string | null>;
    const booked: Appointment = {
      id: `apt-${crypto.randomUUID().slice(0, 8)}`,
      reference: "",
      patient: { id: p.id, number: p.number, name: p.name, sex: p.sex, age: p.age },
      clinic: b.clinic ?? "General OPD",
      service: b.service ?? "",
      clinician_name: b.clinician_name ?? "Not assigned",
      starts_at: new Date(`${b.date}T${b.time}`).toISOString(),
      duration_minutes: Number(b.duration_minutes ?? 20),
      status: "scheduled",
      branch: store.branches.find((x) => x.id === b.branch_id) ?? store.branches[0],
      booked_at: now,
      notes: b.notes,
    };
    store.appointments.unshift(booked);
    return booked;
  }
  if (name === "care-team") {
    if (method === "GET") return mine.team;
    if (id) mine.team = mine.team.filter((m) => m.id !== id);
    else {
      const member = store.members.find((m) => m.id === (body as { staff: string }).staff);
      mine.team.push({ id: `care-${crypto.randomUUID().slice(0, 8)}`, staff_name: member?.user.full_name ?? "Staff member", created_at: now });
    }
    return null;
  }
  if (name === "documents") {
    if (method === "DELETE") {
      mine.documents = mine.documents.filter((d) => d.id !== id);
      return null;
    }
    if (method === "POST") {
      const file = (body as FormData).get("file") as File;
      mine.documents.unshift({ id: crypto.randomUUID(), name: file.name, content_type: file.type, size_bytes: file.size, added_by: YOU, can_open: true, created_at: now, file });
    }
    return id ? mine.documents.find((d) => d.id === id)?.file : mine.documents.map((d) => ({ ...d, file: undefined }));
  }
  return undefined;
}
