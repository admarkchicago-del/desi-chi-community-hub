import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Ticket, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useUserVouchers, type VoucherWithDeal } from "@/hooks/useVouchers";
import VoucherCard from "@/components/deals/VoucherCard";
import VoucherQRModal from "@/components/deals/VoucherQRModal";
import { effectiveStatus } from "@/lib/vouchers";

const AccountVouchers = () => {
  const { user, loading: authLoading } = useAuth();
  const { vouchers, loading } = useUserVouchers();
  const [qrOpen, setQrOpen] = useState(false);
  const [active, setActive] = useState<VoucherWithDeal | null>(null);

  const groups = useMemo(() => {
    const g: Record<string, VoucherWithDeal[]> = { active: [], used: [], expired: [] };
    for (const v of vouchers) {
      const s = effectiveStatus(v);
      if (s === "issued") g.active.push(v);
      else if (s === "redeemed") g.used.push(v);
      else g.expired.push(v);
    }
    return g;
  }, [vouchers]);

  const showQR = (v: VoucherWithDeal) => { setActive(v); setQrOpen(true); };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold inline-flex items-center gap-2">
              <Ticket className="h-6 w-6 text-primary" /> My Vouchers
            </h1>
            <p className="text-sm text-muted-foreground mt-1">All deals you've claimed — show the QR or code in-store to redeem.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button asChild variant="outline" size="sm"><Link to="/account/deal-alerts">Alerts</Link></Button>
            <Button asChild variant="outline" size="sm"><Link to="/account/rewards">Rewards</Link></Button>
            <Button asChild size="sm"><Link to="/deals">Browse deals</Link></Button>
          </div>
        </div>

        {authLoading ? null : !user ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-12 text-center">
            <Sparkles className="h-8 w-8 mx-auto text-primary" />
            <p className="mt-3 text-sm">Sign in to view your vouchers.</p>
            <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
          </div>
        ) : (
          <Tabs defaultValue="active" className="mt-6">
            <TabsList>
              <TabsTrigger value="active">Active ({groups.active.length})</TabsTrigger>
              <TabsTrigger value="used">Used ({groups.used.length})</TabsTrigger>
              <TabsTrigger value="expired">Expired ({groups.expired.length})</TabsTrigger>
            </TabsList>
            {(["active","used","expired"] as const).map((key) => (
              <TabsContent key={key} value={key} className="mt-4">
                {loading ? (
                  <div className="text-sm text-muted-foreground">Loading…</div>
                ) : groups[key].length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
                    No vouchers here yet.
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {groups[key].map((v) => <VoucherCard key={v.id} v={v} onShowQR={showQR} />)}
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        )}
      </section>

      <VoucherQRModal
        voucher={active}
        dealTitle={active?.deal?.title}
        open={qrOpen}
        onOpenChange={setQrOpen}
      />

      <Footer />
      <MobileNav />
    </div>
  );
};

export default AccountVouchers;
