import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Ticket, QrCode, Clock, CheckCircle2, XCircle } from "lucide-react";
import type { VoucherWithDeal } from "@/hooks/useVouchers";
import { effectiveStatus } from "@/lib/vouchers";

type Props = {
  v: VoucherWithDeal;
  onShowQR: (v: VoucherWithDeal) => void;
};

const STATUS_STYLES: Record<string, string> = {
  issued: "bg-emerald-500/10 text-emerald-700 border-emerald-500/30",
  redeemed: "bg-muted text-muted-foreground border-border",
  expired: "bg-rose-500/10 text-rose-700 border-rose-500/30",
  void: "bg-rose-500/10 text-rose-700 border-rose-500/30",
};

const STATUS_ICON: Record<string, any> = {
  issued: Ticket,
  redeemed: CheckCircle2,
  expired: Clock,
  void: XCircle,
};

export const VoucherCard = ({ v, onShowQR }: Props) => {
  const status = effectiveStatus(v);
  const Icon = STATUS_ICON[status] || Ticket;
  return (
    <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
      <div className="flex">
        {v.deal?.image && (
          <img src={v.deal.image} alt="" className="hidden sm:block w-32 h-full object-cover" />
        )}
        <div className="flex-1 p-4 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {v.deal?.discount_label && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">{v.deal.discount_label}</span>
              )}
              <h3 className="text-base font-bold leading-snug line-clamp-2">
                {v.deal ? (
                  <Link to={`/deals/${v.deal.slug}`} className="hover:text-primary">{v.deal.title}</Link>
                ) : (
                  "Deal"
                )}
              </h3>
            </div>
            <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${STATUS_STYLES[status]}`}>
              <Icon className="h-3 w-3" /> {status}
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <code className="text-sm font-bold tracking-widest text-foreground">{v.code}</code>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => onShowQR(v)} disabled={status !== "issued"}>
                <QrCode className="h-3.5 w-3.5" /> QR
              </Button>
            </div>
          </div>

          <div className="mt-2 text-[11px] text-muted-foreground">
            Issued {new Date(v.issued_at).toLocaleDateString()}
            {v.expires_at && <> · expires {new Date(v.expires_at).toLocaleDateString()}</>}
            {v.redeemed_at && <> · redeemed {new Date(v.redeemed_at).toLocaleDateString()}</>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoucherCard;
