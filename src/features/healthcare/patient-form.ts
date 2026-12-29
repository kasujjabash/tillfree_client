import { ageFrom, checkBirthDate } from "@/components/forms/birth-date";
import type { PatientInput, PatientRecord } from "./patients";

/** The answers of the registration and edit forms, all as typed. */
export const EMPTY = {
  name: "",
  date_of_birth: "",
  sex: "",
  phone_e164: "",
  email: "",
  address: "",
  preferred_language: "",
  next_of_kin_name: "",
  next_of_kin_relationship: "",
  next_of_kin_phone: "",
  branch_id: "",
  clinical_info: "",
  /** "yes" when an adult's emergency contact agreed for them. */
  guardian: "",
  consent: "",
};
export type Answers = typeof EMPTY;
export type FieldName = keyof Answers;
export type Errors = Partial<Record<FieldName, string>>;

export const SECTIONS = [
  { id: "personal", title: "Personal information", fields: ["name", "date_of_birth", "sex", "phone_e164", "email", "address", "preferred_language"] },
  { id: "contact", title: "Emergency contact", fields: ["next_of_kin_name", "next_of_kin_relationship", "next_of_kin_phone"] },
  { id: "organisation", title: "Organisation information", fields: ["branch_id"] },
  { id: "additional", title: "Additional information", fields: ["clinical_info", "guardian", "consent"] },
] as const satisfies readonly { id: string; title: string; fields: readonly FieldName[] }[];

export const isChild = (a: Answers) => Boolean(a.date_of_birth) && !checkBirthDate(a.date_of_birth) && ageFrom(a.date_of_birth) < 18;

const REQUIRED: [FieldName, string][] = [
  ["name", "Enter the patient's full name."],
  ["date_of_birth", "Enter the date of birth, or the age."],
  ["phone_e164", "Enter a phone number."],
  ["address", "Enter where the patient lives."],
  ["next_of_kin_name", "Enter who to contact."],
  ["next_of_kin_relationship", "Choose how they are related."],
  ["next_of_kin_phone", "Enter their phone number."],
  ["branch_id", "Choose a branch."],
  ["consent", "Tell the patient, then tick the box."],
];

/** Children often have no phone; an old record keeps the gaps it was made with. */
export function isRequired(field: FieldName, a: Answers, before?: Answers) {
  if (field === "phone_e164" && isChild(a)) return false;
  if (before) return field !== "consent" && Boolean(before[field]) && REQUIRED.some(([name]) => name === field);
  return REQUIRED.some(([name]) => name === field);
}

const isPhone = (value: string) => /^(0\d{9}|\+?256\d{9}|\+(?!256)\d{9,15})$/.test(value.replace(/[\s()-]/g, ""));

export function check(a: Answers, before?: Answers): Errors {
  const errors: Errors = {};
  for (const [field, message] of REQUIRED) if (isRequired(field, a, before) && !a[field].trim()) errors[field] = message;
  if (a.date_of_birth) {
    const wrong = checkBirthDate(a.date_of_birth);
    if (wrong) errors.date_of_birth = wrong;
  }
  for (const field of ["phone_e164", "next_of_kin_phone"] as const) {
    if (a[field].trim() && !isPhone(a[field])) errors[field] = "Enter a 10-digit number, e.g. +256 774 960 352";
  }
  if (a.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email.trim())) errors.email = "Enter a valid email address.";
  return errors;
}

export function answersOf(p: PatientRecord): Answers {
  return {
    ...EMPTY,
    name: p.name,
    date_of_birth: p.date_of_birth ?? (p.birth_year ? String(p.birth_year) : ""),
    sex: p.sex === "unknown" ? "" : p.sex,
    phone_e164: p.phone_e164 ?? "",
    email: p.email ?? "",
    address: p.address,
    preferred_language: p.preferred_language,
    next_of_kin_name: p.next_of_kin?.name ?? "",
    next_of_kin_relationship: p.next_of_kin?.relationship ?? "",
    next_of_kin_phone: p.next_of_kin?.phone_e164 ?? "",
    branch_id: p.branch?.id ?? "",
    clinical_info: p.clinical_info ?? "",
  };
}

const PLAIN = ["name", "date_of_birth", "phone_e164", "email", "address", "preferred_language", "next_of_kin_name", "next_of_kin_relationship", "next_of_kin_phone", "branch_id", "clinical_info"] as const;

/** Everything for a new patient; for an edit, only what changed. */
export function toInput(a: Answers, before?: Answers): PatientInput {
  const input: PatientInput = {};
  for (const field of PLAIN) if (!before || a[field] !== before[field]) input[field] = a[field].trim().replace(/ {2,}/g, " ");
  if (!before || a.sex !== before.sex) input.sex = a.sex || "unknown";
  if (!before && (isChild(a) || a.guardian)) input.guardian_name = a.next_of_kin_name.trim();
  return input;
}
