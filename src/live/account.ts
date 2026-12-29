/** Sign-in, account and security. */
import type { Profile, SecurityOverview, UserSession } from "@/features/account/types";
import type { LoginResult } from "@/features/authentication/api";
import type { User } from "@/types/api";
import { blankToNull, type LiveCall, type Route, toE164, withFieldNames } from "./shared";

interface Me {
  id: string;
  email: string;
  email_verified: boolean;
  phone: string | null;
  full_name: string;
  locale: string;
  timezone: string;
  mfa_enabled: boolean;
}

interface Tokens {
  access_token?: string;
  mfa_required?: boolean;
  mfa_token?: string;
  invitation_token?: string;
}

interface Session {
  id: string;
  user_agent: string;
  ip_address: string | null;
  created_at: string;
  last_used_at: string;
  current: boolean;
}

const auth = <T>({ raw }: LiveCall, path: string, body: unknown) => raw<T>(path, { method: "POST", body, skipAuthRetry: true });

const toUser = (me: Me): User => ({
  id: me.id,
  email: me.email,
  full_name: me.full_name || me.email,
  phone_e164: me.phone,
  locale: me.locale || "en-GB",
  timezone: blankToNull(me.timezone),
  email_verified: me.email_verified,
});

const toProfile = (me: Me): Profile => ({
  full_name: me.full_name,
  email: me.email,
  pending_email: null,
  phone_e164: me.phone,
  job_title: null,
  locale: me.locale || "en-GB",
  timezone: blankToNull(me.timezone),
});

/** Reads "Chrome on macOS" out of a browser's user agent. Order matters: Edge and Opera also say Chrome. */
function describeDevice(agent: string): Pick<UserSession, "device" | "browser" | "platform"> {
  const find = (names: [RegExp, string][]) => names.find(([test]) => test.test(agent))?.[1];
  const browser = find([[/Edg/, "Edge"], [/OPR|Opera/, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const device = find([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android device"], [/Mac OS/, "Mac"], [/Windows/, "Windows computer"], [/Linux/, "Linux computer"]]);
  return {
    browser: browser ?? "Unknown browser",
    device: device ?? "Unknown device",
    platform: /iPad|Tablet/.test(agent) ? "tablet" : /Mobi|iPhone|Android/.test(agent) ? "mobile" : "desktop",
  };
}

async function security(call: LiveCall): Promise<SecurityOverview> {
  const [me, sessions] = await Promise.all([call.get<Me>("/me/"), call.get<Session[]>("/me/sessions/")]);
  return {
    mfa: { enabled: me.mfa_enabled, method: me.mfa_enabled ? "authenticator" : null, phone_hint: null, enabled_at: null },
    password_changed_at: null,
    sessions: sessions.map((s) => ({
      id: s.id,
      ...describeDevice(s.user_agent),
      location: "",
      ip_address: s.ip_address ?? "Unknown address",
      last_active_at: s.last_used_at,
      created_at: s.created_at,
      current: s.current,
    })),
  };
}

export const accountRoutes: Route[] = [
  [
    "POST",
    "/auth/login/",
    async (call): Promise<LoginResult> => {
      const { email, password, remember_me = true } = call.body as { email: string; password: string; remember_me?: boolean };
      const identifier = email.includes("@") ? email : toE164(email);
      const tokens = await auth<Tokens>(call, "/auth/login/", { identifier, password, remember_me, use_cookie: true });
      if (tokens.invitation_token) return { invitation_token: tokens.invitation_token };
      return tokens.mfa_required ? { mfa_token: tokens.mfa_token! } : { access: tokens.access_token! };
    },
  ],
  [
    "POST",
    "/auth/mfa/verify/",
    async (call): Promise<LoginResult> => {
      const { mfa_token, code } = call.body as { mfa_token: string; code: string };
      const clean = code.replace(/\s/g, "");
      const proof = /^\d{6}$/.test(clean) ? { code: clean } : { recovery_code: clean };
      const tokens = await auth<Tokens>(call, "/auth/mfa/verify/", { mfa_token, ...proof, use_cookie: true });
      return { access: tokens.access_token! };
    },
  ],
  ["POST", "/auth/refresh/", async (call) => ({ access: (await auth<Tokens>(call, "/auth/token/refresh/", {})).access_token })],
  ["POST", "/auth/logout/", (call) => auth(call, "/auth/logout/", {})],
  [
    "POST",
    "/auth/register/",
    ({ body, ...call }) =>
      withFieldNames(
        { phone: "phone_e164" },
        auth({ body, ...call }, "/auth/register/", { email: body.email, password: body.password, full_name: body.full_name, phone: body.phone_e164, accept_terms: true }),
      ),
  ],
  ["POST", "/auth/verify-email/", (call) => auth(call, "/auth/verify-email/", call.body)],
  ["POST", "/auth/verify-email/resend/", (call) => auth(call, "/auth/verify-email/resend/", call.body)],
  ["POST", "/auth/email/confirm/", (call) => auth(call, "/auth/email/confirm/", call.body)],
  ["POST", "/auth/password/reset/", (call) => auth(call, "/auth/password/forgot/", call.body)],
  ["POST", "/auth/password/reset/confirm/", (call) => auth(call, "/auth/password/reset/", call.body)],
  ["GET", "/invitations/preview/", (call) => auth(call, "/invitations/preview/", { token: call.query.token })],
  [
    "POST",
    "/invitations/accept/",
    async (call): Promise<LoginResult> => ({ access: (await auth<Tokens>(call, "/invitations/accept-new/", { ...call.body, use_cookie: true })).access_token! }),
  ],
  ["POST", "/invitations/join/", (call) => call.send("POST", "/invitations/accept/", call.body)],

  ["GET", "/me/", async (call) => toUser(await call.get<Me>("/me/"))],
  ["GET", "/me/profile/", async (call) => toProfile(await call.get<Me>("/me/"))],
  [
    "PATCH",
    "/me/profile/",
    async (call) => {
      const p = call.body as Partial<Profile>;
      const patch = { full_name: p.full_name, phone: p.phone_e164 ? toE164(p.phone_e164) : null, locale: p.locale, timezone: p.timezone ?? "" };
      return toProfile(await withFieldNames({ phone: "phone_e164" }, call.send<Me>("PATCH", "/me/", patch)));
    },
  ],
  ["GET", "/me/security/", security],
  ["POST", "/me/email/", (call) => withFieldNames({ new_email: "email" }, call.send("POST", "/auth/email/change/", call.body))],
  ["POST", "/me/password/", (call) => call.send("POST", "/auth/password/change/", call.body)],
  ["POST", "/me/email-code/send/", (call) => call.send("POST", "/auth/mfa/email/send/", {})],
  ["POST", "/me/email-code/verify/", (call) => call.send("POST", "/auth/mfa/email/verify/", { ...call.body, use_cookie: true })],
  ["POST", "/me/mfa/setup/", (call) => call.send("POST", "/auth/mfa/totp/setup/", {})],
  ["POST", "/me/mfa/confirm/", (call) => call.send("POST", "/auth/mfa/totp/confirm/", call.body)],
  ["POST", "/me/mfa/disable/", (call) => call.send("POST", "/auth/mfa/totp/disable/", call.body)],
  ["DELETE", "/me/sessions/:id/", (call) => call.send("DELETE", `/me/sessions/${encodeURIComponent(call.params[0])}/`)],
  [
    "POST",
    "/me/sessions/revoke-others/",
    async (call) => {
      const others = (await call.get<Session[]>("/me/sessions/")).filter((s) => !s.current);
      await Promise.all(others.map((s) => call.send("DELETE", `/me/sessions/${s.id}/`)));
      return { revoked: others.length };
    },
  ],
];
