import {
  Activity,
  Bed,
  Boxes,
  Briefcase,
  Calendar,
  Coffee,
  Contact,
  FileText,
  FlaskConical,
  GraduationCap,
  House,
  type LucideIcon,
  Package,
  Pill,
  Receipt,
  ShoppingCart,
  Truck,
  UserRoundCheck,
  UsersRound,
  Wallet,
} from "lucide-react";

import type { Industry } from "@/types/api";

// Keys are the server's: GET /organisation-options/ and /role-templates/.
const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const ORGANISATION_TYPES = options({
  private_healthcare_provider: "Private healthcare provider",
  public_healthcare_provider: "Public health facility",
  nonprofit_healthcare_provider: "Non-profit healthcare provider",
  retail_business: "Shop or retail business",
  service_business: "Service business",
  private_company: "Private company",
  nonprofit: "Non-profit organisation",
  other: "Other",
});

export const ORGANISATION_SIZES = options({
  "1-10": "1–10 people",
  "11-50": "11–50 people",
  "51-200": "51–200 people",
  "201-500": "201–500 people",
  "501+": "More than 500 people",
});

export const COUNTRIES = options({ UG: "Uganda", KE: "Kenya", TZ: "Tanzania", RW: "Rwanda" });

interface Module {
  code: string;
  label: string;
  icon: LucideIcon;
}

export const ENVIRONMENTS: Record<
  Industry,
  { label: string; short: string; badge: string; description: string; icon: LucideIcon; modules: Module[]; defaultOff: string[]; required: string; requiredReason: string }
> = {
  healthcare: {
    label: "Healthcare Management",
    short: "Healthcare",
    badge: "Available",
    description: "Home treatment, bedside care, nursing, labs, medicine delivery.",
    icon: Activity,
    required: "healthcare.patients",
    requiredReason: "Most healthcare modules depend on Patients.",
    defaultOff: ["healthcare.bedside_care"],
    modules: [
      { code: "healthcare.patients", label: "Patients", icon: UsersRound },
      { code: "healthcare.scheduling", label: "Appointments", icon: Calendar },
      { code: "healthcare.home_care", label: "Home Care", icon: House },
      { code: "healthcare.bedside_care", label: "Bedside Care", icon: Bed },
      { code: "healthcare.workforce", label: "Staff Scheduling", icon: UserRoundCheck },
      { code: "healthcare.laboratory", label: "Laboratory", icon: FlaskConical },
      { code: "healthcare.pharmacy", label: "Medicines & Delivery", icon: Pill },
      { code: "healthcare.clinical_records", label: "Clinical Records", icon: FileText },
      { code: "healthcare.billing", label: "Billing", icon: Receipt },
    ],
  },
  business: {
    label: "Business Operations",
    short: "Business",
    badge: "Available",
    description: "Sales, inventory, customers, suppliers, procurement, expenses.",
    icon: Briefcase,
    required: "business.catalogue",
    requiredReason: "Sales, inventory and procurement depend on Products.",
    defaultOff: [],
    modules: [
      { code: "business.catalogue", label: "Products", icon: Package },
      { code: "business.sales", label: "Sales", icon: ShoppingCart },
      { code: "business.customers", label: "Customers", icon: Contact },
      { code: "business.inventory", label: "Inventory", icon: Boxes },
      { code: "business.invoicing", label: "Invoicing", icon: Receipt },
      { code: "business.procurement", label: "Procurement", icon: Truck },
      { code: "business.expenses", label: "Expenses", icon: Wallet },
    ],
  },
};

export const FUTURE_ENVIRONMENTS = [
  { label: "Education", icon: GraduationCap },
  { label: "Logistics", icon: Truck },
  { label: "Hospitality", icon: Coffee },
];

export const DEPARTMENTS: Record<Industry, string[]> = {
  healthcare: ["Home Care", "Bedside Care", "Laboratory", "Pharmacy & Delivery", "Administration"],
  business: ["Sales", "Stores", "Finance", "Operations", "Administration"],
};

export const TEAM_ROLES: Record<Industry, { value: string; label: string }[]> = {
  healthcare: options({
    administrator: "Administrator",
    healthcare_professional: "Healthcare Professional",
    healthcare_nurse: "Nurse",
    healthcare_laboratory: "Laboratory Personnel",
    healthcare_delivery: "Delivery Personnel",
    healthcare_receptionist: "Receptionist",
    healthcare_clinical_lead: "Clinical Lead",
  }),
  business: options({
    administrator: "Administrator",
    manager: "Branch Manager",
    cashier: "Cashier",
    storekeeper: "Stock Keeper",
    staff: "Staff",
  }),
};

export const defaultModules = (industry: Industry) => {
  const { modules, defaultOff } = ENVIRONMENTS[industry];
  return modules.map((m) => m.code).filter((code) => !defaultOff.includes(code));
};

/** First thing to do in a new workspace. `path` is relative to the organisation. */
export const NEXT_STEPS: Record<Industry, { label: string; path: string; module?: string }[]> = {
  healthcare: [
    { label: "Register your first patient", path: "healthcare/patients/new" },
    { label: "Create an appointment or home visit", path: "healthcare/appointments", module: "healthcare.scheduling" },
    { label: "Print QR labels for patient cards", path: "healthcare/patients" },
    { label: "Review role permissions", path: "roles" },
  ],
  business: [
    { label: "Add your first product", path: "business/products" },
    { label: "Record a sale", path: "business/sales", module: "business.sales" },
    { label: "Add a customer", path: "business/customers", module: "business.customers" },
    { label: "Review role permissions", path: "roles" },
  ],
};
