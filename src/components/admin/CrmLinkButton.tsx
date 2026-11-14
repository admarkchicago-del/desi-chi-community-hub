import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/auditLog";

/**
 * Quick "Link to CRM" button — finds or creates a crm_contact for the given
 * email/phone and associates it with the source entity. Used from listing,
 * business, lead, or order rows.
 */
export function CrmLinkButton({
  email, phone, name, sourceType, sourceId, compact,
}: {
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  sourceType: string;
  sourceId: string;
  compact?: boolean;
}) {
  const [loading, setLoading] = useState(false);

  const link = async () => {
    if (!email && !phone) {
      toast.error("No email or phone on this record to link to CRM.");
      return;
    }
    setLoading(true);
    try {
      // Look up an existing contact by email or phone.
      let q = supabase.from("crm_contacts").select("id").limit(1);
      if (email) q = q.eq("email", email);
      else if (phone) q = q.eq("phone", phone);
      const { data: existing } = await q;
      let contactId = existing?.[0]?.id;

      if (!contactId) {
        const { data: created, error } = await supabase
          .from("crm_contacts")
          .insert({
            email: email || null, phone: phone || null, name: name || null,
            source: sourceType, source_id: sourceId,
          } as any)
          .select("id").single();
        if (error) throw error;
        contactId = created.id;
      }

      await logAudit({
        entity_type: "crm_contacts", entity_id: contactId, action: "create",
        meta: { linked_from: sourceType, source_id: sourceId },
      });
      toast.success(existing?.[0] ? "Linked to existing CRM contact." : "Created new CRM contact.");
    } catch (err: any) {
      toast.error(err?.message ?? "Couldn't link to CRM.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button size="sm" variant="outline" onClick={link} disabled={loading} className="gap-1.5">
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
      {compact ? "CRM" : "Link to CRM"}
    </Button>
  );
}
