"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";

import { endSession, onSessionEnded, refreshAccessToken, setAccessToken } from "@/lib/auth/session";
import type { User } from "@/types/api";
import { type Credentials, getMe, login, type LoginResult, logout, verifyTwoStep } from "./api";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";
type SessionEndReason = "expired" | "signed_out";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  /** Why the last session in this page ended; null if none has. RequireAuth uses it to pick the sign-in URL. */
  endReason: SessionEndReason | null;
  /** Without `access` there is one more step: a two-step code (completeTwoStep) or an invitation to accept. */
  signIn: (input: Credentials) => Promise<LoginResult>;
  completeTwoStep: (mfaToken: string, code: string) => Promise<void>;
  /** Starts the session from an access token the server has just issued. */
  startSession: (access: string) => Promise<void>;
  /** Reads the account again, e.g. after its email was confirmed. */
  refreshUser: () => Promise<User>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [endReason, setEndReason] = useState<SessionEndReason | null>(null);
  const queryClient = useQueryClient();

  // Restore the session on load: the refresh cookie (if any) yields a new access token.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await refreshAccessToken();
      if (!ok) {
        if (!cancelled) setStatus("unauthenticated");
        return;
      }
      try {
        const me = await getMe();
        if (!cancelled) {
          setUser(me);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled) setStatus("unauthenticated");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // A failed refresh anywhere in the app ends the session here. Navigation to
  // sign-in is left to RequireAuth (a single redirect, so the reason survives).
  useEffect(
    () =>
      onSessionEnded((reason) => {
        // Drop every cached response so nothing from this session can render again.
        queryClient.clear();
        setUser(null);
        setEndReason(reason);
        setStatus("unauthenticated");
      }),
    [queryClient],
  );

  const startSession = useCallback(async (access: string) => {
    setAccessToken(access);
    const me = await getMe();
    setUser(me);
    setEndReason(null);
    setStatus("authenticated");
  }, []);

  const signIn = useCallback(
    async (input: Credentials) => {
      const result = await login(input);
      if (result.access) await startSession(result.access);
      return result;
    },
    [startSession],
  );

  const completeTwoStep = useCallback(
    async (mfaToken: string, code: string) => {
      const { access } = await verifyTwoStep({ mfa_token: mfaToken, code });
      await startSession(access!);
    },
    [startSession],
  );

  const refreshUser = useCallback(async () => {
    const me = await getMe();
    setUser(me);
    return me;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logout();
    } finally {
      endSession("signed_out");
    }
  }, []);

  const value = useMemo(
    () => ({ status, user, endReason, signIn, completeTwoStep, startSession, refreshUser, signOut }),
    [status, user, endReason, signIn, completeTwoStep, startSession, refreshUser, signOut],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** Same as useAuth, but asserts a signed-in user. Use below <RequireAuth>. */
export function useCurrentUser() {
  const { user } = useAuth();
  if (!user) throw new Error("useCurrentUser called without a signed-in user");
  return user;
}
