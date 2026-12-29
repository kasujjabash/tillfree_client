import { apiRequest } from "@/lib/api/client";
import type { User } from "@/types/api";

export interface Credentials {
  email: string;
  password: string;
  /** PROPOSED: false asks for a refresh cookie that ends with the browser session. */
  remember_me?: boolean;
}

export function login(input: Credentials) {
  return apiRequest<{ access: string }>("/auth/login/", { method: "POST", body: input, skipAuthRetry: true });
}

export interface RegisterInput {
  email: string;
  password: string;
  full_name: string;
  /** PROPOSED: not accepted by the server yet. */
  phone_e164: string;
}

/** POST /auth/register/ — answers 202. The live server also emails a confirmation link before an organisation can be created. */
export function register(input: RegisterInput) {
  return apiRequest<void>("/auth/register/", { method: "POST", body: input, skipAuthRetry: true });
}

export function logout() {
  return apiRequest<void>("/auth/logout/", { method: "POST", skipAuthRetry: true });
}

export function requestPasswordReset(input: { email: string }) {
  return apiRequest<void>("/auth/password/reset/", { method: "POST", body: input, skipAuthRetry: true });
}

export function getMe(signal?: AbortSignal) {
  return apiRequest<User>("/me/", { signal });
}

/** Only same-site relative paths are accepted as post-login destinations (no open redirects). */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** POST /auth/password/reset/confirm/ — the token comes from the emailed link. 400 token_invalid when expired or used. */
export function confirmPasswordReset(input: { token: string; new_password: string }) {
  return apiRequest<void>("/auth/password/reset/confirm/", { method: "POST", body: input, skipAuthRetry: true });
}

export interface InvitationPreview {
  email: string;
  organisation_name: string;
  role_name: string;
  invited_by: string;
  /** True when this email already has a Tillfree account: sign in to accept instead of creating one. */
  account_exists: boolean;
}

/** GET /invitations/preview/?token= — public; 404 when expired, withdrawn or already accepted. */
export function getInvitation(token: string, signal?: AbortSignal) {
  return apiRequest<InvitationPreview>("/invitations/preview/", { query: { token }, signal, skipAuthRetry: true });
}

/** POST /invitations/accept/ — creates the account and activates the membership. */
export function acceptInvitation(input: { token: string; full_name: string; password: string }) {
  return apiRequest<void>("/invitations/accept/", { method: "POST", body: input, skipAuthRetry: true });
}
