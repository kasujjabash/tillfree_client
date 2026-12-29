"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { ChevronDown, Copy, Download, Filter, MoreHorizontal, Pencil, Plus, Search, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/data-display/panel";
import { PersonAvatar } from "@/components/data-display/person-avatar";
import { PillTabs } from "@/components/data-display/pill-tabs";
import { Spinner } from "@/components/feedback/spinner";
import { EmptyState, ErrorState, StateAction } from "@/components/feedback/states";
import { todayIso } from "@/components/forms/birth-date";
import { Page, PageHeader } from "@/components/layout/page";
import { DataTable } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useRecordList } from "@/features/records/api";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { usePagination } from "@/hooks/use-pagination";
import { describeError, isApiError } from "@/lib/api/errors";
import { formatDate, formatNumber, formatPhone } from "@/lib/formatting";
import { cn } from "@/lib/utils";
import { type Patient, PATIENTS, useExportPatients, usePatientCounts } from "../patients";
import { SEX, SEX_CHOICES } from "../reference";
import { bornText, dayText, PatientStatus } from "./shared";

const ANY = "any";
type StatusFilter = typeof ANY | "active" | "home_care" | "inactive";

const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: ANY, label: "Any" },
  { value: "active", label: "Active" },
  { value: "home_care", label: "Under home care" },
  { value: "inactive", label: "Inactive" },
];

const PERIODS = [
  { value: ANY, label: "Any time" },
  { value: "0", label: "Today" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "365", label: "Last 12 months" },
];

const daysAgo = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return new Intl.DateTimeFormat("en-CA").format(d);
};

const isChild = (p: Patient) => p.age !== null && p.age < 18;

function contactNote(p: Patient) {
  if (isChild(p) && p.next_of_kin) return `Guardian: ${p.next_of_kin.name}`;
  return p.email ?? "—";
}

const ageText = (age: number | null) => (age === null ? "—" : age < 1 ? "Under 1" : String(age));

export function PatientsScreen() {
  const { can, href, format, branches, allBranches, activeBranch, setActiveBranchId } = useWorkspace();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>(ANY);
  const [period, setPeriod] = useState(ANY);
  const [sex, setSex] = useState(ANY);

  const term = useDebouncedValue(search.trim(), 300);
  const branch = activeBranch?.id;
  const filters = {
    status: status === ANY ? undefined : status,
    branch,
    sex: sex === ANY ? undefined : sex,
    registered_from: period === ANY ? undefined : daysAgo(Number(period)),
    registered_to: period === "0" ? todayIso() : undefined,
  };
  const query = { ...filters, search: term || undefined };
  const page = usePagination(JSON.stringify(query), 10);
  const list = useRecordList<Patient>(PATIENTS, { ...query, page: page.page, page_size: page.pageSize });
  if (isApiError(list.error) && ["invalid_page", "not_found"].includes(list.error.code) && page.page !== 1) page.setPage(1);
  const counts = usePatientCounts(branch).data;
  const exporting = useExportPatients();

  const locked = isApiError(list.error) && ["mfa_required", "email_code_required"].includes(list.error.code);
  const canExport = can("healthcare.patient.export") && !locked;
  const canCreate = can("healthcare.patient.create") && !locked;
  const canEdit = can("healthcare.patient.update");
  const filtered = Boolean(term) || status !== ANY || period !== ANY || sex !== ANY;

  const exportList = (ids?: string[]) =>
    exporting.mutate({ query: ids ? {} : filters, ids }, { onSuccess: () => toast.success("Patient list downloaded"), onError: (error) => toast.error(describeError(error)) });
  const open = (p: Patient) => router.push(href(`healthcare/patients/${p.id}`));

  const columns = useMemo<ColumnDef<Patient, unknown>[]>(
    () => [
      { id: "number", header: "Patient ID", cell: ({ row }) => <span className="font-mono text-meta text-secondary-foreground">{row.original.number}</span> },
      {
        id: "name",
        header: "Patient",
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <PersonAvatar name={row.original.name} />
            <Link href={href(`healthcare/patients/${row.original.id}`)} className="max-w-44 truncate font-medium hover:text-primary hover:underline">
              {row.original.name}
            </Link>
          </div>
        ),
      },
      {
        id: "contact",
        header: "Contact",
        cell: ({ row }) => (
          <div className="max-w-40">
            <p className="tabular-nums">{row.original.phone_e164 ? formatPhone(row.original.phone_e164) : "—"}</p>
            <p className="truncate text-meta text-muted-foreground">{contactNote(row.original)}</p>
          </div>
        ),
      },
      {
        id: "age",
        header: "Age · DOB",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {ageText(row.original.age)} · {bornText(row.original, format)}
          </span>
        ),
      },
      {
        id: "sex",
        header: "Gender",
        cell: ({ row }) => (
          <span title={SEX[row.original.sex]}>
            <span aria-hidden>{row.original.sex === "unknown" ? "—" : SEX[row.original.sex][0]}</span>
            <span className="sr-only">{SEX[row.original.sex]}</span>
          </span>
        ),
      },
      { id: "branch", header: "Branch", cell: ({ row }) => <span className="block max-w-28 truncate">{row.original.branch?.name ?? "—"}</span> },
      { id: "registered", header: "Registered", cell: ({ row }) => <span className="text-secondary-foreground">{formatDate(row.original.registered_at, format)}</span> },
      { id: "last_visit", header: "Last visit", cell: ({ row }) => <span className="text-secondary-foreground">{row.original.last_visit_at ? dayText(row.original.last_visit_at, format) : "—"}</span> },
      { id: "status", header: "Status", cell: ({ row }) => <PatientStatus patient={row.original} /> },
      {
        id: "actions",
        size: 44,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => <RowMenu patient={row.original} canEdit={canEdit} />,
      },
    ],
    [format, href, canEdit],
  );

  return (
    <Page>
      <PageHeader
        title="Patients"
        description={counts && `${formatNumber(counts.all, format)} ${counts.all === 1 ? "patient" : "patients"} registered`}
        actions={
          <>
            {canExport && (
              <Button variant="outline" size="action" onClick={() => exportList()} disabled={exporting.isPending || !list.data?.count || Boolean(term)} title={term ? "Clear the search to export" : undefined}>
                {exporting.isPending ? <Spinner size={16} /> : <Download aria-hidden />}
                Export
              </Button>
            )}
            {canCreate && (
              <Button variant="cta" size="action" asChild>
                <Link href={href("healthcare/patients/new")}>
                  <Plus aria-hidden />
                  Add patient
                </Link>
              </Button>
            )}
          </>
        }
      />
      {locked ? (
        <Panel>
          <ErrorState error={list.error} />
        </Panel>
      ) : (
        <>
          <PillTabs
            label="Patients to show"
            className="mb-4"
            value={status}
            onChange={setStatus}
            options={STATUSES.map((s) => {
              const count = counts?.[s.value === ANY ? "all" : s.value];
              const label = s.value === ANY ? "All patients" : s.label;
              return { value: s.value, label: count === undefined ? label : `${label} · ${formatNumber(count, format)}` };
            })}
          />
          <DataTable<Patient>
            label="Patients"
            columns={columns}
            data={list.data?.results}
            getRowId={(p) => p.id}
            isLoading={list.isPending}
            isFetching={list.isFetching}
            error={list.error}
            onRetry={() => list.refetch()}
            sorting={[]}
            onSortingChange={() => undefined}
            onRowClick={open}
            dense
            enableSelection={canExport}
            bulkActions={(rows) => (
              <Button variant="ghost" size="sm" disabled={exporting.isPending} onClick={() => exportList(rows.map((p) => p.id))}>
                <Download aria-hidden />
                Export {rows.length}
              </Button>
            )}
            toolbar={() => (
              <div className="flex w-full flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-80">
                  <Search className="pointer-events-none absolute inset-y-0 left-4 my-auto size-4 text-muted-foreground" aria-hidden />
                  <Input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name, patient ID or phone"
                    aria-label="Search by name, patient ID or phone"
                    className="h-10 rounded-full border-border bg-surface pl-10"
                  />
                </div>
                {branches.length > 1 && (
                  <FilterPill
                    label="Branch"
                    value={branch ?? ANY}
                    onChange={(id) => setActiveBranchId(id === ANY ? null : id)}
                    options={[...(allBranches ? [{ value: ANY, label: "All" }] : []), ...branches.map((b) => ({ value: b.id, label: b.name }))]}
                  />
                )}
                <FilterPill label="Status" value={status} onChange={(v) => setStatus(v as StatusFilter)} options={STATUSES} />
                <FilterPill label="Registered" value={period} onChange={setPeriod} options={PERIODS} />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="action" className="text-primary hover:text-primary sm:ml-auto">
                      <Filter aria-hidden />
                      {sex === ANY ? "More filters" : `Gender: ${SEX_CHOICES.find((s) => s.value === sex)?.label}`}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuLabel className="text-meta font-normal text-muted-foreground">Gender</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={sex} onValueChange={setSex}>
                      {[{ value: ANY, label: "Any" }, ...SEX_CHOICES].map((o) => (
                        <DropdownMenuRadioItem key={o.value} value={o.value}>
                          {o.label}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
            pagination={{ page: page.page, pageSize: page.pageSize, count: list.data?.count ?? 0, onPageChange: page.setPage, noun: list.data?.count === 1 ? "patient" : "patients" }}
            emptyState={
              filtered ? (
                <EmptyState icon={Users} title="No matches" description="No patient matches. Try the whole phone number or patient ID, or change the filters." />
              ) : (
                <EmptyState
                  icon={Users}
                  title="No patients registered"
                  description="Register patients so their visits and documents stay together."
                  action={
                    canCreate && (
                      <StateAction variant="cta" asChild>
                        <Link href={href("healthcare/patients/new")}>Add patient</Link>
                      </StateAction>
                    )
                  }
                />
              )
            }
            renderMobileRow={(p) => (
              <Link href={href(`healthcare/patients/${p.id}`)} className="flex items-center gap-3 px-3.5 py-3 hover:bg-accent/60">
                <PersonAvatar name={p.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-meta text-muted-foreground tabular-nums">
                    {p.number} · {p.phone_e164 ? formatPhone(p.phone_e164) : contactNote(p)}
                  </p>
                </div>
                <PatientStatus patient={p} />
              </Link>
            )}
          />
          <p className="mt-6 text-meta text-secondary-foreground">
            Privacy: the directory shows identity and contact details only. Clinical information is never shown in list views and is available in the patient profile to authorised roles.
          </p>
        </>
      )}
    </Page>
  );
}

/** "Branch: All", with its choices in a menu. */
function FilterPill({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  const chosen = options.find((o) => o.value === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="action" className={cn("max-w-full", value !== ANY && "border-primary text-primary")}>
          <ChevronDown aria-hidden />
          <span className="truncate">
            {label}: {chosen?.label ?? "All"}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-48">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RowMenu({ patient, canEdit }: { patient: Patient; canEdit: boolean }) {
  const { href } = useWorkspace();
  const profile = href(`healthcare/patients/${patient.id}`);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${patient.name}`}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem asChild>
          <Link href={profile}>
            <UserRound aria-hidden />
            Open profile
          </Link>
        </DropdownMenuItem>
        {canEdit && (
          <DropdownMenuItem asChild>
            <Link href={`${profile}/edit`}>
              <Pencil aria-hidden />
              Edit details
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() =>
            navigator.clipboard
              .writeText(patient.number)
              .then(() => toast.success("Patient ID copied"))
              .catch(() => toast.error("Couldn't copy to the clipboard"))
          }
        >
          <Copy aria-hidden />
          Copy patient ID
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
