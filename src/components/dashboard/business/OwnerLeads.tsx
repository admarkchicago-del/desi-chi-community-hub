import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Loader2, Mail, Phone } from "lucide-react";
import EmptyState from "@/components/dashboard/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import type { OwnerBusiness } from "@/hooks/useOwnerBusinesses";

interface Row {
  id: string;
  type: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  message: string | null;
  status: string;
  created_at: string;
}

/** Leads are scoped by RLS to businesses owned by the authenticated user. */
export default function OwnerLeads({ business }: { business: OwnerBusiness }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    supabase
      .from("leads")
      .select("id, type, name, email, phone, message, status, created_at")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        if (!active) return;
        setRows((data as any[]) || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [business.id]);

  if (loading) return <div className="p-8 text-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></div>;

  if (!rows.length) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No inquiries yet"
        description="When someone contacts your business through Desi Herald, their inquiry will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((l) => (
        <Card key={l.id}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium">{l.name || "Anonymous"}</span>
              <Badge variant="outline" className="capitalize text-[11px]">{l.type}</Badge>
              <Badge variant="secondary" className="capitalize text-[11px]">{l.status}</Badge>
              <span className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1">
              {l.email && <a className="flex items-center gap-1 hover:text-foreground" href={`mailto:${l.email}`}><Mail className="h-3 w-3" />{l.email}</a>}
              {l.phone && <a className="flex items-center gap-1 hover:text-foreground" href={`tel:${l.phone}`}><Phone className="h-3 w-3" />{l.phone}</a>}
            </div>
            {l.message && <p className="text-sm mt-2">{l.message}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
