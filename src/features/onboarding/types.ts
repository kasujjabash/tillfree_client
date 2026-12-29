import type { Industry, OrganisationSummary } from "@/types/api";

export interface OrganisationDetails {
  name: string;
  organisation_type: string;
  size: string;
  country_code: string;
  contact_email: string;
  contact_phone: string;
}

export interface BranchDraft {
  id: string;
  name: string;
  address: string;
  is_main: boolean;
  departments: string[];
}

export interface InviteDraft {
  id: string;
  full_name: string;
  email: string;
  role_key: string;
}

/** Everything typed during setup. Nothing reaches the server until the last step. */
export interface OnboardingDraft {
  organisation: OrganisationDetails;
  industry: Industry;
  multiple_branches: boolean;
  branches: BranchDraft[];
  modules: string[];
  invitations: InviteDraft[];
}

/**
 * POST /api/v1/organisations/ — creates the workspace in one transaction; the
 * caller becomes its Owner. The server takes `name` and `country_code` today;
 * in live mode src/live/organisation.ts sends the rest in follow-up requests.
 */
/** `invitations_sent` can be lower than asked: the server skips addresses it can't invite. */
export interface CreatedOrganisationResult extends OrganisationSummary {
  invitations_sent?: number;
}

export interface CreateOrganisationInput extends OrganisationDetails {
  industries: Industry[];
  modules: string[];
  branches: Omit<BranchDraft, "id">[];
  invitations: Omit<InviteDraft, "id">[];
}

/** What the "Your workspace is ready" screen shows. */
export interface CompletedSetup {
  organisation: Pick<OrganisationSummary, "id" | "name" | "slug">;
  industry: Industry;
  branches: number;
  modules: string[];
  invitations: number;
}
