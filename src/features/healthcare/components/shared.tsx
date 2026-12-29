import { StatusBadge } from "@/components/feedback/status-badge";
import { type FormatContext, formatDate } from "@/lib/formatting";
import type { Patient } from "../patients";
import { type PatientRef, SEX } from "../reference";

/** "Female, 34 yrs" — short demographic line used under a patient's name. */
export function sexAge(p: Pick<PatientRef, "sex" | "age">) {
  if (p.age === null) return SEX[p.sex];
  if (p.age < 1) return `${SEX[p.sex]}, under 1 yr`;
  return `${SEX[p.sex]}, ${p.age} ${p.age === 1 ? "yr" : "yrs"}`;
}

/** The date of birth, or roughly when: some patients only know their age. */
export function bornText(p: { date_of_birth: string | null; birth_year?: number | null }, format: FormatContext) {
  if (p.date_of_birth) return formatDate(p.date_of_birth, format);
  return p.birth_year ? `About ${p.birth_year}` : "—";
}

/** "Today" and "Yesterday", otherwise the date. */
export function dayText(iso: string, format: FormatContext) {
  const day = formatDate(iso, format);
  if (day === formatDate(new Date().toISOString(), format)) return "Today";
  if (day === formatDate(new Date(Date.now() - 86_400_000).toISOString(), format)) return "Yesterday";
  return day;
}

/** One badge: home care stands for an active patient with a home visit booked. */
export function PatientStatus({ patient }: { patient: Pick<Patient, "status" | "home_care"> }) {
  if (patient.status === "deceased") return <StatusBadge>Deceased</StatusBadge>;
  if (patient.status === "inactive") return <StatusBadge>Inactive</StatusBadge>;
  return patient.home_care ? <StatusBadge tone="info">Under home care</StatusBadge> : <StatusBadge tone="success">Active</StatusBadge>;
}

/** Patient name with number and demographics underneath, for table cells. */
export function PatientCell({ patient, extra }: { patient: PatientRef; extra?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{patient.name}</p>
      <p className="truncate text-meta text-muted-foreground">
        <span className="tabular-nums">{patient.number}</span>
        {patient.sex !== "unknown" && ` · ${sexAge(patient)}`}
        {extra}
      </p>
    </div>
  );
}

export const PATIENT_FIELD = {
  name: "patient",
  label: "Patient",
  type: "text",
  required: true,
  placeholder: "Patient name or number, e.g. KMC-000123",
  wide: true,
} as const;

/** Muted text cell, with an em dash for empty values. */
export function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground">{children ?? "—"}</span>;
}
