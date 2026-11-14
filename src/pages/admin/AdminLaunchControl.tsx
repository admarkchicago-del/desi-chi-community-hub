import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LaunchReadinessPanel from "@/components/admin/launch/LaunchReadinessPanel";
import LivePriceBookPanel from "@/components/admin/launch/LivePriceBookPanel";
import MarketReadinessPanel from "@/components/admin/launch/MarketReadinessPanel";
import LaunchMonitoringPanel from "@/components/admin/launch/LaunchMonitoringPanel";
import LaunchTargetsPanel from "@/components/admin/launch/LaunchTargetsPanel";
import SupportQueuePanel from "@/components/admin/launch/SupportQueuePanel";

/**
 * D10 — Production launch control.
 *
 * Approval → configuration → production safety → limited activation →
 * monitoring. Nothing on this page turns money on by itself: live billing is
 * refused by the database until every required approval is recorded and every
 * required live price is mapped, and it can be stopped instantly from here.
 */
export default function AdminLaunchControl() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Launch control</h1>
        <p className="text-sm text-muted-foreground">
          The production gate for paid directory products. Free listings, claims, search and analytics are unaffected by
          anything here — these controls only govern whether, where and what the directory sells.
        </p>
      </div>

      <Tabs defaultValue="readiness">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="readiness">Readiness & controls</TabsTrigger>
          <TabsTrigger value="pricing">Live price book</TabsTrigger>
          <TabsTrigger value="markets">Market scope</TabsTrigger>
          <TabsTrigger value="monitoring">Monitoring</TabsTrigger>
          <TabsTrigger value="targets">Targets & baseline</TabsTrigger>
          <TabsTrigger value="support">Support queue</TabsTrigger>
        </TabsList>
        <TabsContent value="readiness" className="mt-4"><LaunchReadinessPanel /></TabsContent>
        <TabsContent value="pricing" className="mt-4"><LivePriceBookPanel /></TabsContent>
        <TabsContent value="markets" className="mt-4"><MarketReadinessPanel /></TabsContent>
        <TabsContent value="monitoring" className="mt-4"><LaunchMonitoringPanel /></TabsContent>
        <TabsContent value="targets" className="mt-4"><LaunchTargetsPanel /></TabsContent>
        <TabsContent value="support" className="mt-4"><SupportQueuePanel /></TabsContent>
      </Tabs>
    </div>
  );
}
