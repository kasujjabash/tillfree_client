import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useWorkspace } from "@/features/workspace/workspace-provider";
import { apiRequest } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/query-keys";
import type { Appointment } from "./components/appointments-screen";
import type { BranchRef, PatientRef } from "./reference";

export const PATIENTS = "/healthcare/patients/";

/** A row of the directory: identity and contacts, never clinical information. */
export interface Patient {
  id: string;
  /** Patient number, e.g. PT-2026-000123. */
  number: string;
  name: string;
  sex: PatientRef["sex"];
  /** Calendar date "YYYY-MM-DD"; null when only the year is known. */
  date_of_birth: string | null;
  /** Set instead of the date when only the age was given. */
  birth_year?: number | null;
  age: number | null;
  phone_e164: string | null;
  email: string | null;
  next_of_kin: { name: string; relationship: string; phone_e164: string | null } | null;
  /** Branch where the patient was registered. */
  branch: BranchRef | null;
  status: "active" | "inactive" | "deceased";
  /** A home visit is booked. */
  home_care: boolean;
  last_visit_at: string | null;
  registered_at: string;
}

/** The whole record, shown on the profile. */
export interface PatientRecord extends Patient {
  address: string;
  preferred_language: string;
  /** Null when this member may not read it; `has_clinical_info` says whether there is any. */
  clinical_info: string | null;
  has_clinical_info: boolean;
}

/** What the registration and edit forms send. A field left out stays as it is. */
export interface PatientInput {
  name?: string;
  sex?: string;
  /** "YYYY-MM-DD", or "YYYY" when only the age is known. */
  date_of_birth?: string;
  phone_e164?: string;
  email?: string;
  address?: string;
  preferred_language?: string;
  next_of_kin_name?: string;
  next_of_kin_relationship?: string;
  next_of_kin_phone?: string;
  branch_id?: string;
  /** Added to what is there for someone who may not read it. */
  clinical_info?: string;
  /** Who agreed, when it wasn't the patient. */
  guardian_name?: string;
  status?: "active" | "inactive";
}

export interface PatientCounts {
  all: number;
  active: number;
  home_care: number;
  inactive: number;
}

export interface PatientDocument {
  id: string;
  name: string;
  content_type: string;
  size_bytes: number;
  added_by: string;
  can_open: boolean;
  created_at: string;
}

export interface PatientActivity {
  kind: string;
  at: string;
  by: string;
  detail: string;
}

export interface CareTeamMember {
  id: string;
  staff_name: string;
  created_at: string;
}

export interface PatientDraft {
  answers: Record<string, string>;
  saved_at: string;
}

const path = (id: string, rest = "") => `${PATIENTS}${encodeURIComponent(id)}/${rest}`;

function usePart<T>(id: string, rest = "", enabled = true) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: [...queryKeys.org(organisation.id).records.endpoint(PATIENTS), "one", id, rest],
    queryFn: ({ signal }) => apiRequest<T>(path(id, rest), { organisationId: organisation.id, signal }),
    enabled,
  });
}

export const usePatient = (id: string) => usePart<PatientRecord>(id);
export const usePatientActivity = (id: string) => usePart<PatientActivity[]>(id, "activity/");
export const usePatientDocuments = (id: string) => usePart<PatientDocument[]>(id, "documents/");
export const useCareTeam = (id: string) => usePart<CareTeamMember[]>(id, "care-team/");
export const usePatientAppointments = (id: string, enabled: boolean) => usePart<Appointment[]>(id, "appointments/", enabled);

export function usePatientCounts(branch: string | undefined) {
  const { organisation } = useWorkspace();
  return useQuery({
    queryKey: queryKeys.org(organisation.id).records.summary(PATIENTS, branch ?? null),
    queryFn: ({ signal }) => apiRequest<PatientCounts>(`${PATIENTS}counts/`, { organisationId: organisation.id, query: { branch }, signal }),
  });
}

/** Any change to patients. Everything that shows them is read again afterwards. */
function usePatientChange<Input, Result>(change: (organisationId: string, input: Input) => Promise<Result>) {
  const { organisation } = useWorkspace();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => change(organisation.id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.org(organisation.id).records.all }),
  });
}

export const useRegisterPatient = () =>
  usePatientChange((organisationId, { input, idempotencyKey }: { input: PatientInput; idempotencyKey: string }) =>
    apiRequest<PatientRecord>(PATIENTS, { method: "POST", organisationId, body: input, idempotencyKey }),
  );

export const useUpdatePatient = (id: string) =>
  usePatientChange((organisationId, input: PatientInput) => apiRequest<PatientRecord>(path(id), { method: "PATCH", organisationId, body: input }));

export const useAddDocument = () =>
  usePatientChange((organisationId, { id, file }: { id: string; file: File }) => {
    const body = new FormData();
    body.append("file", file);
    return apiRequest<PatientDocument>(path(id, "documents/"), { method: "POST", organisationId, body });
  });

export const useRemoveDocument = (id: string) =>
  usePatientChange((organisationId, documentId: string) => apiRequest<void>(path(id, `documents/${encodeURIComponent(documentId)}/`), { method: "DELETE", organisationId }));

export const useAddToCareTeam = (id: string) =>
  usePatientChange((organisationId, staff: string) => apiRequest<CareTeamMember>(path(id, "care-team/"), { method: "POST", organisationId, body: { staff } }));

export const useEndCare = (id: string) =>
  usePatientChange((organisationId, assignment: string) => apiRequest<void>(path(id, `care-team/${encodeURIComponent(assignment)}/end/`), { method: "POST", organisationId }));

export function useOpenDocument(id: string) {
  const { organisation } = useWorkspace();
  return useMutation({
    mutationFn: (document: PatientDocument) => apiRequest<Blob>(path(id, `documents/${encodeURIComponent(document.id)}/`), { organisationId: organisation.id, file: true }),
    onSuccess: (blob, document) => saveFile(document.name, blob),
  });
}

/** `ids` limits it to those patients; otherwise everyone matching the filters. */
export function useExportPatients() {
  const { organisation } = useWorkspace();
  return useMutation({
    mutationFn: ({ query, ids }: { query: Record<string, string | undefined>; ids?: string[] }) =>
      apiRequest<{ name: string; content: string }>(`${PATIENTS}export/`, { method: "POST", organisationId: organisation.id, query, body: ids ? { ids } : {} }),
    onSuccess: ({ name, content }) => saveFile(name, new Blob(["\ufeff", content.replace(/^\ufeff/, "")], { type: "text/csv;charset=utf-8" })),
  });
}

/** The member's own unfinished registration. Read once: afterwards the form is what counts. */
export function usePatientDraft(enabled: boolean) {
  const { organisation } = useWorkspace();
  const key = [...queryKeys.org(organisation.id).all, "patient-draft"];
  const draft = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => (await apiRequest<PatientDraft | undefined>("/healthcare/patient-draft/", { organisationId: organisation.id, signal })) ?? null,
    enabled,
    gcTime: 0,
    staleTime: Infinity,
  });
  const save = useMutation({
    mutationFn: (answers: Record<string, string>) => apiRequest<PatientDraft>("/healthcare/patient-draft/", { method: "PUT", organisationId: organisation.id, body: { answers } }),
  });
  const discard = useMutation({ mutationFn: () => apiRequest<void>("/healthcare/patient-draft/", { method: "DELETE", organisationId: organisation.id }) });
  return { draft, save, discard };
}

export function saveFile(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
