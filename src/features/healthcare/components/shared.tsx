import { type PatientRef, SEX } from "../reference";

/** "Female, 34 yrs" — short demographic line used under a patient's name. */
export function sexAge(p: Pick<PatientRef, "sex" | "age">) {
  if (p.age < 1) return `${SEX[p.sex]}, under 1 yr`;
  return `${SEX[p.sex]}, ${p.age} ${p.age === 1 ? "yr" : "yrs"}`;
}

/** Patient name with number and demographics underneath, for table cells. */
export function PatientCell({ patient, extra }: { patient: PatientRef; extra?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{patient.name}</p>
      <p className="truncate text-meta text-muted-foreground">
        <span className="tabular-nums">{patient.number}</span> · {sexAge(patient)}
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
