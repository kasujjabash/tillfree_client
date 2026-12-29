"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";

import { endSession, onSessionEnded, refreshAccessToken, setAccessToken } from "@/lib/auth/session";
import type { User } from "@/types/api";
import { type Credentials, getMe, login, logout } from "./api";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";
type SessionEndReason = "expired" | "signed_out";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  /** Why the last session in this page ended; null if none has. RequireAuth uses it to pick the sign-in URL. */
  endReason: SessionEndReason | null;
  signIn: (input: Credentials) => Promise<void>;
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

  const signIn = useCallback(async (input: Credentials) => {
    const { access } = await login(input);
    setAccessToken(access);
    const me = await getMe();
    setUser(me);
    setEndReason(null);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logout();
    } finally {
      endSession("signed_out");
    }
  }, []);

  const value = useMemo(
    () => ({ status, user, endReason, signIn, signOut }),
    [status, user, endReason, signIn, signOut],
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
