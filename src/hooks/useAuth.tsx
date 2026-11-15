import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { securityRpc } from "@/lib/account/security";
import { safeReturnPath, sessionIdFromAccessToken } from "@/lib/account/authSafety";
import { useNavigate } from "react-router-dom";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  /** True while any session is still being verified; guarded pages must wait rather than redirect. */
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  user: null, session: null, loading: true, isAdmin: false,
  signOut: async () => {},
});

/** Tab-local marker for a session this tab closed. Holds only a provider session id, never tokens. */
export const CLOSED_SESSION_KEY = "desiherald.auth.closed";
const readClosed = () => { try { return sessionStorage.getItem(CLOSED_SESSION_KEY); } catch { return null; } };
const writeClosed = (value: string | null) => {
  try { if (value) sessionStorage.setItem(CLOSED_SESSION_KEY, value); else sessionStorage.removeItem(CLOSED_SESSION_KEY); } catch { /* storage unavailable: in-memory closure still applies */ }
};

/** Called by explicit sign-in forms: a newly created session replaces any closed one. */
export function beginExplicitSignIn() { writeClosed(null); }

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const actor = useRef<string | null>(null);
  const boundSession = useRef<string | null>(null);
  const latestSession = useRef<Session | null>(null);
  const generation = useRef(0);
  const closed = useRef<string | null>(readClosed());
  const [identityVersion, setIdentityVersion] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  // A closed session stays closed for automatic same-session events (focus SIGNED_IN, refresh, reload).
  const isClosed = (s: Session) => {
    if (!closed.current) return false;
    const sid = sessionIdFromAccessToken(s.access_token);
    return sid === null || sid === closed.current;
  };

  function invalidate(pending: boolean) {
    actor.current = null; boundSession.current = null;
    void queryClient.cancelQueries().catch(() => {});
    queryClient.clear();
    void supabase.removeAllChannels().catch(() => {});
    setIsAdmin(false); setUser(null); setSession(null); setLoading(pending);
    setIdentityVersion(v => v + 1);
  }

  useEffect(() => {
    let alive = true;
    const current = (version: number) => alive && version === generation.current;
    async function validate(s: Session, version: number) {
      if (!current(version)) return;
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!current(version)) return;
        if (error || !data.user || data.user.id !== s.user.id) { invalidate(false); return; }
        await securityRpc("account_profile_ensure_v1");
        if (!current(version)) return;
        await securityRpc("account_security_summary_v1");
        if (!current(version)) return;
        const roles = await supabase.from("user_roles").select("role").eq("user_id",data.user.id).eq("role","admin").maybeSingle();
        if (!current(version)) return;
        if (roles.error) { invalidate(false); return; }
        actor.current = s.user.id; boundSession.current = sessionIdFromAccessToken(s.access_token);
        setUser(data.user); setSession(s); setIsAdmin(!!roles.data); setLoading(false);
        try {
          const raw=sessionStorage.getItem("desiherald.auth.return");
          if(raw){sessionStorage.removeItem("desiherald.auth.return");const intent=JSON.parse(raw);if(intent.expires>Date.now())navigate(safeReturnPath(intent.path),{replace:true});}
        }catch{ /* Malformed return intent cannot grant a destination. */ }
      } catch {
        if (current(version)) invalidate(false);
      }
    }
    function accept(s: Session | null, version: number) {
      latestSession.current = s;
      if (!s) { invalidate(false); return; }
      if (isClosed(s)) { if (actor.current) invalidate(false); else setLoading(false); return; }
      if (closed.current) { closed.current = null; writeClosed(null); }
      const same = actor.current === s.user.id && boundSession.current !== null && boundSession.current === sessionIdFromAccessToken(s.access_token);
      // Same account + same session (token refresh, user update): revalidate in place, keeping drafts.
      // Any other identity: purge private state now and keep guarded pages pending until verified.
      if (!same) invalidate(true);
      setTimeout(() => { if (current(version)) void validate(s, version); }, 0);
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Capture event order BEFORE deferral; an old queued callback cannot obtain a new generation.
      const version = ++generation.current;
      if (event === "SIGNED_OUT") { latestSession.current = null; invalidate(false); return; }
      accept(s, version);
    });
    const initialVersion = generation.current;
    void supabase.auth.getSession().then(({data,error}) => {
      if (!current(initialVersion)) return;
      if (error) invalidate(false); else accept(data.session, initialVersion);
    }).catch(() => { if (current(initialVersion)) invalidate(false); });
    return () => { alive=false; generation.current++; sub.subscription.unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient,navigate]);

  const signOut = async () => {
    const s = latestSession.current ?? session;
    closed.current = sessionIdFromAccessToken(s?.access_token) ?? "unidentified";
    writeClosed(closed.current);
    generation.current++;
    invalidate(false);
    const { error } = await supabase.auth.signOut({scope:"local"});
    // This tab stays signed out either way; the caller reports that server confirmation failed.
    if (error) throw new Error("Signed out in this tab, but sign-out could not be confirmed with the server.");
  };

  return (
    <Ctx.Provider value={{ user, session, loading, isAdmin, signOut }}>
      <div key={identityVersion} className="contents">{children}</div>
    </Ctx.Provider>
  );
};

export const useAuth = () => useContext(Ctx);
