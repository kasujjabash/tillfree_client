import { apiRequest } from "@/lib/api/client";
import type { User } from "@/types/api";

export interface Credentials {
  email: string;
  password: string;
  /** PROPOSED: false asks for a refresh cookie that ends with the browser session. */
  remember_me?: boolean;
}

/**
 * The session, a token to finish with the code from the authenticator app, or,
 * for a temporary password, the invitation to accept by choosing a password.
 */
export interface LoginResult {
  access?: string;
  mfa_token?: string;
  invitation_token?: string;
}

export function login(input: Credentials) {
  return apiRequest<LoginResult>("/auth/login/", { method: "POST", body: input, skipAuthRetry: true });
}

/** `code` is the six digits from the authenticator app, or a recovery code. */
export function verifyTwoStep(input: { mfa_token: string; code: string }) {
  return apiRequest<LoginResult>("/auth/mfa/verify/", { method: "POST", body: input, skipAuthRetry: true });
}

export function verifyEmail(token: string) {
  return apiRequest<void>("/auth/verify-email/", { method: "POST", body: { token }, skipAuthRetry: true });
}

/** Confirms a changed address, from the link sent to the new one. */
export function confirmEmailChange(token: string) {
  return apiRequest<void>("/auth/email/confirm/", { method: "POST", body: { token }, skipAuthRetry: true });
}

export function resendVerification(email: string) {
  return apiRequest<void>("/auth/verify-email/resend/", { method: "POST", body: { email }, skipAuthRetry: true });
}

export interface RegisterInput {
  email: string;
  password: string;
  full_name: string;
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
  /** As typed by the person who invited them. */
  full_name?: string;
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

/** Creates the account and activates the membership. The live server also signs the person in. */
export function acceptInvitation(input: { token: string; full_name: string; password: string }) {
  return apiRequest<LoginResult | undefined>("/invitations/accept/", { method: "POST", body: input, skipAuthRetry: true });
}

/** For someone who already has an account and is signed in. */
export function joinOrganisation(token: string) {
  return apiRequest<{ slug: string }>("/invitations/join/", { method: "POST", body: { token } });
}
