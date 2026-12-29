"use client";

import { Download, FileImage, FileSpreadsheet, FileText, FolderOpen, HardDrive, type LucideIcon, Upload, Files, Folders } from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";

import { SortableHeader } from "@/components/tables/data-table-controls";
import { Button } from "@/components/ui/button";
import { RecordsScreen } from "@/features/records/components/records-screen";
import type { RecordContext, RecordScreenConfig } from "@/features/records/types";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { formatDate, formatDateTime, formatNumber } from "@/lib/formatting";
import { type DocumentFile, type DocumentFileType, FILE_TYPES, foldersFor } from "../types";

const TYPE_ICON: Record<DocumentFileType, { icon: LucideIcon; className: string }> = {
  pdf: { icon: FileText, className: "bg-destructive-subtle text-destructive" },
  image: { icon: FileImage, className: "bg-violet-subtle text-violet" },
  spreadsheet: { icon: FileSpreadsheet, className: "bg-success-subtle text-success" },
  document: { icon: FileText, className: "bg-primary-subtle text-primary" },
};

export function formatBytes(bytes: number, ctx: Pick<RecordContext["format"], "locale">) {
  if (bytes < 1024 * 1024) return `${formatNumber(Math.max(1, Math.round(bytes / 1024)), ctx)} KB`;
  return `${formatNumber(Math.round((bytes / 1024 / 1024) * 10) / 10, ctx)} MB`;
}

function folderLabel(value: string, ctx: RecordContext) {
  return foldersFor(ctx.organisation.industries).find((f) => f.value === value)?.label ?? value;
}

function FileIcon({ type }: { type: DocumentFileType }) {
  const t = TYPE_ICON[type];
  const Icon = t.icon;
  return (
    <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${t.className}`} aria-hidden>
      <Icon className="size-4" />
    </span>
  );
}

const download = (d: DocumentFile) => toast.success(`Downloading ${d.name}`, { description: "Sample data: no file is stored." });

function buildConfig(folders: { value: string; label: string }[]): RecordScreenConfig<DocumentFile> {
  return {
  title: "Documents",
  description: (ctx) => `Contracts, licences, receipts and other files for ${ctx.organisation.name}, in one place.`,
  endpoint: "/documents/files/",
  noun: "files",
  searchPlaceholder: "Search by file name or uploader",
  sortFields: { name: "name", size: "size", created_at: "created_at" },
  defaultSorting: [{ id: "created_at", desc: true }],
  filters: (ctx) => [
    { key: "folder", title: "Folder", options: foldersFor(ctx.organisation.industries) },
    { key: "file_type", title: "Type", options: Object.entries(FILE_TYPES).map(([value, label]) => ({ value, label })) },
  ],
  tabs: { key: "recent", options: [{ value: null, label: "All files" }, { value: "yes", label: "Added in the last 30 days" }] },
  stats: [
    { key: "total", label: "Files", icon: Files, tint: "blue", detail: () => "In your branches" },
    { key: "recent", label: "Added this month", icon: Upload, tint: "green", detail: () => "In the last 30 days" },
    { key: "folders", label: "Folders in use", icon: Folders, tint: "violet", detail: (_, ctx) => `Of ${foldersFor(ctx.organisation.industries).length} folders` },
    { key: "storage_mb", label: "Storage used", icon: HardDrive, tint: "amber", detail: () => "Megabytes" },
  ],
  columns: (ctx) => [
    {
      id: "name",
      meta: { label: "Name" },
      enableHiding: false,
      header: ({ column }) => <SortableHeader column={column} title="Name" />,
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-3">
          <FileIcon type={row.original.file_type} />
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.name}</p>
            <p className="truncate text-meta text-muted-foreground">
              {FILE_TYPES[row.original.file_type]} · {formatBytes(row.original.size_bytes, ctx.format)}
            </p>
          </div>
        </div>
      ),
    },
    { id: "folder", meta: { label: "Folder" }, header: "Folder", cell: ({ row }) => <span className="text-muted-foreground">{folderLabel(row.original.folder, ctx)}</span> },
    { id: "branch", meta: { label: "Branch" }, header: "Branch", cell: ({ row }) => <span className="text-muted-foreground">{row.original.branch?.name ?? "All branches"}</span> },
    { id: "uploaded_by", meta: { label: "Uploaded by" }, header: "Uploaded by", cell: ({ row }) => <span className="text-muted-foreground">{row.original.uploaded_by?.name ?? "—"}</span> },
    {
      id: "size",
      meta: { label: "Size" },
      header: ({ column }) => <SortableHeader column={column} title="Size" />,
      cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{formatBytes(row.original.size_bytes, ctx.format)}</span>,
    },
    {
      id: "created_at",
      meta: { label: "Added" },
      header: ({ column }) => <SortableHeader column={column} title="Added" />,
      cell: ({ row }) => <span className="text-muted-foreground">{formatDate(row.original.created_at, ctx.format)}</span>,
    },
  ],
  defaultColumnVisibility: { size: false },
  create: {
    label: "Upload file",
    permission: "documents.file.upload",
    title: "Upload a file",
    description: "PDF, Word, Excel, CSV, JPG or PNG, up to 20 MB.",
    submitLabel: "Upload",
    success: (d) => `${(d as DocumentFile).name} uploaded`,
    fields: [
      { name: "name", label: "File name", type: "text", required: true, placeholder: "e.g. Trading licence 2026.pdf", description: "Include the extension, e.g. .pdf", wide: true },
      { name: "folder", label: "Folder", type: "select", required: true, options: folders },
      { name: "branch_id", label: "Branch", type: "select", options: "branches", description: "Leave empty for the whole organisation." },
      { name: "description", label: "Notes", type: "textarea", placeholder: "Optional", wide: true },
    ],
  },
  detail: {
    title: (d) => d.name,
    subtitle: (d, ctx) => `${FILE_TYPES[d.file_type]} · ${formatBytes(d.size_bytes, ctx.format)}`,
    sections: (d, ctx) => [
      {
        title: "File",
        items: [
          { label: "Folder", value: folderLabel(d.folder, ctx) },
          { label: "Branch", value: d.branch?.name ?? "All branches" },
          { label: "Uploaded by", value: d.uploaded_by?.name ?? "—" },
          { label: "Added", value: formatDateTime(d.created_at, ctx.format) },
          { label: "Last changed", value: formatDateTime(d.updated_at, ctx.format) },
          { label: "Size", value: formatBytes(d.size_bytes, ctx.format) },
          { label: "Notes", value: d.description ?? "—", wide: true },
        ],
      },
    ],
    actions: (d) => (
      <Button onClick={() => download(d)}>
        <Download aria-hidden />
        Download
      </Button>
    ),
  },
  renderMobileRow: (d, ctx) => (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <FileIcon type={d.file_type} />
      <div className="min-w-0">
        <p className="truncate font-medium">{d.name}</p>
        <p className="mt-0.5 truncate text-meta text-muted-foreground">
          {folderLabel(d.folder, ctx)} · {formatDate(d.created_at, ctx.format)}
        </p>
      </div>
    </div>
  ),
  emptyIcon: FolderOpen,
  emptyTitle: "No files yet",
  emptyDescription: "Upload contracts, licences and receipts so your team can find them when they need them.",
  };
}

export function DocumentsScreen() {
  const { organisation } = useWorkspace();
  const industries = organisation.industries;
  const config = useMemo(() => buildConfig(foldersFor(industries)), [industries]);
  return <RecordsScreen config={config} />;
}
