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
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let alive = true;
    async function validate(s: Session | null) {
      const version = ++generation.current;
      if (actor.current !== (s?.user.id ?? null)) {
        actor.current = s?.user.id ?? null;
        void queryClient.cancelQueries();
        queryClient.clear();
        void supabase.removeAllChannels();
        setIsAdmin(false);
        setUser(null);
      }
      if (!s) { setSession(null); setUser(null); setLoading(false); return; }
      const { data, error } = await supabase.auth.getUser();
      if (!alive || version !== generation.current) return;
      if (data.user?.id !== s.user.id) { setSession(null); setUser(null); setIsAdmin(false); setLoading(false); return; }
      if (error || !data.user) { setSession(null); setUser(null); setLoading(false); return; }
      try {
        await securityRpc("account_profile_ensure_v1");
        await securityRpc("account_security_summary_v1");
      } catch {
        if (alive && version === generation.current) { setUser(null); setSession(null); setIsAdmin(false); setLoading(false); }
        return;
      }
      const roles = await supabase.from("user_roles").select("role").eq("user_id",data.user.id).eq("role","admin").maybeSingle();
      if (!alive || version !== generation.current) return;
      setUser(data.user); setSession(s); setIsAdmin(!!roles.data); setLoading(false);
      try {
        const raw=sessionStorage.getItem("desiherald.auth.return");
        if(raw){sessionStorage.removeItem("desiherald.auth.return");const intent=JSON.parse(raw);if(intent.expires>Date.now())navigate(safeReturnPath(intent.path),{replace:true});}
      }catch{ /* Disabled storage or malformed intent cannot grant a destination. */ }
    }
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      generation.current += 1;
      setIsAdmin(false);
      // Defer provider calls outside the auth lock; discard late identity responses.
      setTimeout(() => { if (alive) void validate(s); },0);
    });
    void supabase.auth.getSession().then(({data}) => validate(data.session));
    return () => { alive=false; generation.current++; sub.subscription.unsubscribe(); };
  }, [queryClient,navigate]);

  const signOut = async () => {
    generation.current++; actor.current = null;
    setUser(null); setSession(null); setIsAdmin(false); setLoading(false);
    await queryClient.cancelQueries(); queryClient.clear(); await supabase.removeAllChannels();
    const { error } = await supabase.auth.signOut({scope:"local"});
    if (error) throw error;
    setUser(null); setSession(null); setIsAdmin(false);
  };

  return (
    <Ctx.Provider value={{ user, session, loading, isAdmin, signOut }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => useContext(Ctx);
