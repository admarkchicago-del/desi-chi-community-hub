import { Phone, MessageCircle, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export default function ContactSellerButtons({
  phone,
  whatsapp,
  email,
  title,
  listingId,
}: {
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  title?: string;
  listingId?: string;
}) {
  const msg = encodeURIComponent(`Hi, I'm interested in your DesiHerald listing${title ? `: ${title}` : ""}.`);
  const track = (kind: "phone" | "whatsapp" | "email") => {
    if (listingId) supabase.rpc("increment_listing_click", { _listing_id: listingId, _kind: kind });
  };
  return (
    <div className="flex flex-wrap gap-2">
      {phone && (
        <Button asChild variant="default" size="sm" onClick={() => track("phone")}>
          <a href={`tel:${phone}`}><Phone className="h-4 w-4" /> Call</a>
        </Button>
      )}
      {whatsapp && (
        <Button asChild variant="hero" size="sm" onClick={() => track("whatsapp")}>
          <a href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}?text=${msg}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        </Button>
      )}
      {email && (
        <Button asChild variant="outline" size="sm" onClick={() => track("email")}>
          <a href={`mailto:${email}?subject=${encodeURIComponent("DesiHerald listing")}&body=${msg}`}>
            <Mail className="h-4 w-4" /> Email
          </a>
        </Button>
      )}
      {!phone && !whatsapp && !email && (
        <span className="text-sm text-muted-foreground">Seller has not provided contact info yet.</span>
      )}
    </div>
  );
}
