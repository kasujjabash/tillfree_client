import type { Industry, Timestamp, UUID } from "@/types/api";

export type DocumentFileType = "pdf" | "image" | "spreadsheet" | "document";

export interface DocumentFile {
  id: UUID;
  name: string;
  folder: string;
  file_type: DocumentFileType;
  size_bytes: number;
  description: string | null;
  uploaded_by: { id: UUID; name: string } | null;
  branch: { id: UUID; name: string } | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export const FILE_TYPES: Record<DocumentFileType, string> = {
  pdf: "PDF",
  image: "Image",
  spreadsheet: "Spreadsheet",
  document: "Document",
};

/** Extension → type. Shared with the mock so the upload validation matches. */
export const FILE_EXTENSIONS: Record<string, DocumentFileType> = {
  pdf: "pdf",
  jpg: "image",
  jpeg: "image",
  png: "image",
  xlsx: "spreadsheet",
  xls: "spreadsheet",
  csv: "spreadsheet",
  docx: "document",
  doc: "document",
  txt: "document",
};

export const DOCUMENT_FOLDERS: Record<Industry, { value: string; label: string }[]> = {
  business: [
    { value: "contracts", label: "Contracts" },
    { value: "receipts", label: "Invoices & receipts" },
    { value: "licences", label: "Licences & permits" },
    { value: "tax", label: "Tax returns" },
    { value: "staff", label: "Staff records" },
    { value: "suppliers", label: "Supplier documents" },
  ],
  healthcare: [
    { value: "policies", label: "Policies & SOPs" },
    { value: "licences", label: "Licences & permits" },
    { value: "contracts", label: "Contracts" },
    { value: "insurance", label: "Insurance agreements" },
    { value: "staff", label: "Staff records" },
    { value: "receipts", label: "Invoices & receipts" },
  ],
};

export function foldersFor(industries: Industry[]) {
  return DOCUMENT_FOLDERS[industries.includes("healthcare") ? "healthcare" : "business"];
}
