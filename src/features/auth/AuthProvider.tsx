import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "../../lib/supabase";
import { clearAppStorage } from "./appStorage";
import { signOut as signOutRequest } from "./authApi";
import { AuthContext, type AuthStatus, type AuthContextValue } from "./useSession";

function stateFromSession(session: Session | null) {
  return {
    status: (session ? "authenticated" : "anonymous") as AuthStatus,
    session,
    user: session?.user ?? null
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<{
    status: AuthStatus;
    session: Session | null;
    user: Session["user"] | null;
  }>({ status: "loading", session: null, user: null });

  useEffect(() => {
    let active = true;

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setState(stateFromSession(null));
          return;
        }
        setState(stateFromSession(data.session));
      })
      .catch(() => {
        if (active) setState(stateFromSession(null));
      });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setState(stateFromSession(session));

      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        queryClient.clear();
      }
      if (event === "SIGNED_OUT") clearAppStorage();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const signOut = useCallback(async () => {
    await signOutRequest();
    queryClient.clear();
    clearAppStorage();
    setState(stateFromSession(null));
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(() => ({ ...state, signOut }), [state, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
