/**
 * Reference lists shared by the healthcare screens and the mock API: clinics,
 * payers, the lab test menu, drugs, imaging examinations, wards and staff
 * roles. A real facility configures these; the values here are the standard
 * set any Ugandan hospital, clinic or health centre uses.
 */

export interface BranchRef {
  id: string;
  name: string;
}

/** How a patient appears on every clinical record. */
export interface PatientRef {
  id: string;
  /** Facility patient number, e.g. KMC-000123. */
  number: string;
  name: string;
  sex: "male" | "female" | "other" | "intersex" | "unknown";
  /** null when neither the date nor the year of birth is known. */
  age: number | null;
}

/** Every value a record can hold. Forms offer SEX_CHOICES. */
export const SEX: Record<PatientRef["sex"], string> = { male: "Male", female: "Female", other: "Other", intersex: "Intersex", unknown: "Not recorded" };

export const SEX_CHOICES = (["male", "female", "other"] as const).map((value) => ({ value, label: SEX[value] }));

export const CLINICS = ["General OPD", "Antenatal", "Child health", "Medical clinic", "Surgical clinic", "Dental", "Eye", "HIV care"] as const;
export type Clinic = (typeof CLINICS)[number];

export const CLINICIANS = [
  "Dr. Sarah Namusoke",
  "Dr. Brian Ouma",
  "Dr. Joseph Kizza",
  "Dr. Ruth Nansamba",
  "Dr. Moses Ekwaru",
  "CO Patrick Ocen",
  "CO Agnes Nabukenya",
  "Midwife Esther Nakimuli",
] as const;

/** Who usually sees patients in each clinic. */
export const CLINIC_STAFF: Record<Clinic, readonly string[]> = {
  "General OPD": ["Dr. Brian Ouma", "CO Patrick Ocen", "CO Agnes Nabukenya"],
  Antenatal: ["Midwife Esther Nakimuli", "Dr. Sarah Namusoke"],
  "Child health": ["Dr. Sarah Namusoke", "CO Agnes Nabukenya"],
  "Medical clinic": ["Dr. Joseph Kizza", "Dr. Brian Ouma"],
  "Surgical clinic": ["Dr. Joseph Kizza"],
  Dental: ["Dr. Ruth Nansamba"],
  Eye: ["Dr. Moses Ekwaru"],
  "HIV care": ["CO Patrick Ocen", "Dr. Brian Ouma"],
};

export const CLINIC_SERVICES: Record<Clinic, readonly string[]> = {
  "General OPD": ["General consultation", "Review"],
  Antenatal: ["Antenatal visit", "Post-natal check"],
  "Child health": ["Child immunisation", "Growth monitoring", "Sick child review"],
  "Medical clinic": ["Diabetes follow-up", "Hypertension review", "Asthma review"],
  "Surgical clinic": ["Wound review", "Pre-operative assessment"],
  Dental: ["Dental check-up", "Tooth extraction", "Scaling and polishing"],
  Eye: ["Eye examination", "Vision test"],
  "HIV care": ["ART refill", "Viral load review"],
};

export const CASH = "Cash";
export const INSURERS = ["Jubilee Health", "AAR", "UAP Old Mutual", "Prudential", "Sanlam", "ICEA LION"] as const;
export const PAYERS = [CASH, ...INSURERS] as const;
export const payerOptions = PAYERS.map((p) => ({ value: p, label: p }));

export const DISTRICTS = ["Kampala", "Wakiso", "Mukono", "Mpigi", "Entebbe", "Jinja", "Luweero", "Masaka", "Mbarara", "Gulu", "Mbale", "Lira"] as const;

export const RELATIONSHIPS = ["Spouse", "Parent", "Sibling", "Child", "Guardian", "Friend", "Other"] as const;

export interface LabTest {
  name: string;
  sample: "Blood" | "Urine" | "Stool" | "Sputum" | "Swab";
  /** Expected turnaround in hours. */
  turnaround: number;
  price: number;
}

export const LAB_TESTS: readonly LabTest[] = [
  { name: "Malaria RDT", sample: "Blood", turnaround: 1, price: 10_000 },
  { name: "Blood smear for malaria", sample: "Blood", turnaround: 2, price: 10_000 },
  { name: "Complete blood count", sample: "Blood", turnaround: 3, price: 25_000 },
  { name: "Random blood sugar", sample: "Blood", turnaround: 1, price: 8_000 },
  { name: "HbA1c", sample: "Blood", turnaround: 24, price: 60_000 },
  { name: "Urinalysis", sample: "Urine", turnaround: 2, price: 10_000 },
  { name: "Pregnancy test", sample: "Urine", turnaround: 1, price: 7_000 },
  { name: "HIV test", sample: "Blood", turnaround: 1, price: 0 },
  { name: "Liver function tests", sample: "Blood", turnaround: 24, price: 70_000 },
  { name: "Renal function tests", sample: "Blood", turnaround: 24, price: 65_000 },
  { name: "Stool analysis", sample: "Stool", turnaround: 4, price: 12_000 },
  { name: "Widal test", sample: "Blood", turnaround: 3, price: 15_000 },
  { name: "Sputum for TB (GeneXpert)", sample: "Sputum", turnaround: 48, price: 0 },
  { name: "Blood grouping", sample: "Blood", turnaround: 2, price: 15_000 },
];

export interface Drug {
  name: string;
  /** Unit the quantity counts, e.g. tablets. */
  unit: string;
  price: number;
}

export const DRUGS: readonly Drug[] = [
  { name: "Artemether/Lumefantrine 20/120 mg", unit: "tablets", price: 500 },
  { name: "Amoxicillin 500 mg", unit: "capsules", price: 300 },
  { name: "Paracetamol 500 mg", unit: "tablets", price: 100 },
  { name: "Metformin 500 mg", unit: "tablets", price: 200 },
  { name: "Amlodipine 5 mg", unit: "tablets", price: 300 },
  { name: "ORS sachets", unit: "sachets", price: 500 },
  { name: "Zinc 20 mg", unit: "tablets", price: 200 },
  { name: "Ciprofloxacin 500 mg", unit: "tablets", price: 400 },
  { name: "Metronidazole 400 mg", unit: "tablets", price: 150 },
  { name: "Ferrous sulphate + folic acid", unit: "tablets", price: 100 },
  { name: "Ibuprofen 400 mg", unit: "tablets", price: 150 },
  { name: "Cotrimoxazole 960 mg", unit: "tablets", price: 200 },
  { name: "Salbutamol inhaler", unit: "inhalers", price: 12_000 },
  { name: "Omeprazole 20 mg", unit: "capsules", price: 300 },
];

export type Modality = "xray" | "ultrasound" | "ct";
export const MODALITY: Record<Modality, string> = { xray: "X-ray", ultrasound: "Ultrasound", ct: "CT scan" };

export const IMAGING_EXAMS: readonly { name: string; modality: Modality; price: number }[] = [
  { name: "Chest X-ray", modality: "xray", price: 40_000 },
  { name: "X-ray of a limb", modality: "xray", price: 35_000 },
  { name: "Spine X-ray", modality: "xray", price: 50_000 },
  { name: "Abdominal ultrasound", modality: "ultrasound", price: 50_000 },
  { name: "Obstetric ultrasound", modality: "ultrasound", price: 40_000 },
  { name: "Pelvic ultrasound", modality: "ultrasound", price: 45_000 },
  { name: "CT head", modality: "ct", price: 300_000 },
  { name: "CT abdomen", modality: "ct", price: 400_000 },
];

/** Wards and their bed capacity, by branch (index into the organisation's branches). */
export const WARDS = [
  { id: "ward-ntd-mm", branch: 0, kind: "male_medical", name: "Male medical ward", beds: 20 },
  { id: "ward-ntd-fm", branch: 0, kind: "female_medical", name: "Female medical ward", beds: 20 },
  { id: "ward-ntd-mat", branch: 0, kind: "maternity", name: "Maternity ward", beds: 12 },
  { id: "ward-ntd-paed", branch: 0, kind: "paediatric", name: "Paediatric ward", beds: 14 },
  { id: "ward-ksg-gen", branch: 1, kind: "general", name: "General ward", beds: 16 },
  { id: "ward-ksg-mat", branch: 1, kind: "maternity", name: "Maternity ward", beds: 8 },
] as const;

export const WARD_KIND: Record<(typeof WARDS)[number]["kind"], string> = {
  male_medical: "Male medical",
  female_medical: "Female medical",
  maternity: "Maternity",
  paediatric: "Paediatric",
  general: "General",
};

export const STAFF_ROLES = ["Doctor", "Clinical officer", "Nurse", "Midwife", "Lab technician", "Pharmacist", "Radiographer", "Records officer", "Cashier"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const DEPARTMENTS = ["Outpatients", "Male medical ward", "Female medical ward", "Maternity", "Paediatrics", "Laboratory", "Pharmacy", "Imaging", "Reception"] as const;

export const SHIFT_TIMES = {
  day: { label: "Day", start: "08:00", end: "14:00" },
  evening: { label: "Evening", start: "14:00", end: "20:00" },
  night: { label: "Night", start: "20:00", end: "08:00" },
} as const;
export type ShiftKind = keyof typeof SHIFT_TIMES;

export const toOptions = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));
