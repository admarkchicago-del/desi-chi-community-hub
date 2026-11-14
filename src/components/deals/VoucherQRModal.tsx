import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";
import { qrDataUrl, type Voucher } from "@/lib/vouchers";
import { toast } from "sonner";

type Props = {
  voucher: Voucher | null;
  dealTitle?: string;
  merchant?: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
};

export const VoucherQRModal = ({ voucher, dealTitle, merchant, open, onOpenChange }: Props) => {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!voucher) return;
    qrDataUrl(voucher.code, 320).then(setQr).catch(() => setQr(null));
  }, [voucher]);

  const copy = async () => {
    if (!voucher) return;
    await navigator.clipboard.writeText(voucher.code);
    setCopied(true);
    toast.success("Code copied");
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{dealTitle || "Your voucher"}</DialogTitle>
        </DialogHeader>
        {voucher && (
          <div className="text-center">
            {merchant && <p className="text-sm text-muted-foreground">Show at <span className="font-semibold text-foreground">{merchant}</span></p>}
            <div className="mt-3 mx-auto inline-block rounded-2xl border-2 border-primary/30 p-4 bg-white">
              {qr ? <img src={qr} alt="Voucher QR" className="h-64 w-64" /> : <div className="h-64 w-64 bg-muted rounded-lg animate-pulse" />}
            </div>
            <div className="mt-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Voucher code</div>
              <div className="flex items-center justify-center gap-2 mt-1">
                <code className="text-2xl font-extrabold tracking-[0.2em]">{voucher.code}</code>
                <Button size="sm" variant="ghost" onClick={copy}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Status: <span className="font-semibold capitalize text-foreground">{voucher.status}</span>
                {voucher.expires_at && voucher.status === "issued" && (
                  <> · expires {new Date(voucher.expires_at).toLocaleDateString()}</>
                )}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default VoucherQRModal;
