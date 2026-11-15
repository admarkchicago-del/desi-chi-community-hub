import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { securityRpc } from "@/lib/account/security";
import { safeReturnPath } from "@/lib/account/authSafety";
import { useNavigate } from "react-router-dom";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  user: null, session: null, loading: true, isAdmin: false,
  signOut: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const actor = useRef<string | null>(null);
  const generation = useRef(0);
  const signedOut = useRef(false);
  const [identityVersion, setIdentityVersion] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let alive = true;
    const current = (version: number) => alive && version === generation.current && !signedOut.current;
    function invalidate() {
      actor.current = null;
      void queryClient.cancelQueries().catch(() => {});
      queryClient.clear();
      void supabase.removeAllChannels().catch(() => {});
      setIsAdmin(false); setUser(null); setSession(null); setLoading(false);
      setIdentityVersion(v => v + 1);
    }
    async function validate(s: Session | null, version: number) {
      if (!current(version)) return;
      if (!s) { invalidate(); return; }
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!current(version)) return;
        if (error || !data.user || data.user.id !== s.user.id) { invalidate(); return; }
        await securityRpc("account_profile_ensure_v1");
        if (!current(version)) return;
        await securityRpc("account_security_summary_v1");
        if (!current(version)) return;
        const roles = await supabase.from("user_roles").select("role").eq("user_id",data.user.id).eq("role","admin").maybeSingle();
        if (!current(version)) return;
        if (roles.error) { invalidate(); return; }
        actor.current = s.user.id;
        setUser(data.user); setSession(s); setIsAdmin(!!roles.data); setLoading(false);
        try {
          const raw=sessionStorage.getItem("desiherald.auth.return");
          if(raw){sessionStorage.removeItem("desiherald.auth.return");const intent=JSON.parse(raw);if(intent.expires>Date.now())navigate(safeReturnPath(intent.path),{replace:true});}
        }catch{ /* Malformed return intent cannot grant a destination. */ }
      } catch {
        if (current(version)) invalidate();
      }
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      const version = ++generation.current;
      if (event === "SIGNED_OUT") { signedOut.current = true; invalidate(); return; }
      // Only a newer explicit sign-in can reopen a locally closed identity.
      if (event === "SIGNED_IN" || event === "PASSWORD_RECOVERY") signedOut.current = false;
      if (signedOut.current) return;
      setIsAdmin(false);
      if (actor.current !== (s?.user.id ?? null) || !s || event === "SIGNED_IN") invalidate();
      // Capture event order BEFORE deferral; an old queued callback cannot obtain a new generation.
      setTimeout(() => { if (current(version)) void validate(s, version); },0);
    });
    const initialVersion = generation.current;
    void supabase.auth.getSession().then(({data,error}) => {
      if (!current(initialVersion)) return;
      if (error) invalidate(); else void validate(data.session, initialVersion);
    }).catch(() => { if (current(initialVersion)) invalidate(); });
    return () => { alive=false; generation.current++; sub.subscription.unsubscribe(); };
  }, [queryClient,navigate]);

  const signOut = async () => {
    generation.current++; signedOut.current = true; actor.current = null;
    setIdentityVersion(v => v + 1);
    setUser(null); setSession(null); setIsAdmin(false); setLoading(false);
    void queryClient.cancelQueries().catch(() => {}); queryClient.clear();
    void supabase.removeAllChannels().catch(() => {});
    const { error } = await supabase.auth.signOut({scope:"local"});
    if (error) throw error;
    setUser(null); setSession(null); setIsAdmin(false);
  };

  return (
    <Ctx.Provider value={{ user, session, loading, isAdmin, signOut }}>
      <div key={identityVersion} className="contents">{children}</div>
    </Ctx.Provider>
  );
};

export const useAuth = () => useContext(Ctx);
