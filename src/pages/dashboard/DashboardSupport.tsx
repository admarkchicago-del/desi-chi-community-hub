import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/dashboard/EmptyState";
import { LifeBuoy, BookOpen, Search, MessageSquare, ArrowRight, Send, AlertTriangle } from "lucide-react";
import { mockTickets, helpArticles } from "@/data/dashboardPhase3Mock";

const STATUS_CLS: Record<string, string> = {
  open:     "bg-amber-500/15 text-amber-700 border-amber-500/30",
  waiting:  "bg-sky-500/15 text-sky-700 border-sky-500/30",
  resolved: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30",
  closed:   "bg-muted text-muted-foreground",
};

export default function DashboardSupport() {
  const [q, setQ] = useState("");
  const tickets = mockTickets;
  const open = tickets.filter((t) => t.status === "open" || t.status === "waiting").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Support</h1>
        <p className="text-sm text-muted-foreground">Help articles, contact support, report a problem, and send feedback.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={LifeBuoy} label="Open tickets" value={open} tone={open ? "warn" : "default"} />
        <StatCard icon={MessageSquare} label="Total tickets" value={tickets.length} />
        <StatCard icon={BookOpen} label="Help articles" value={helpArticles.length} />
        <StatCard icon={AlertTriangle} label="Avg response" value="< 24h" tone="success" />
      </div>

      <Tabs defaultValue="help">
        <TabsList>
          <TabsTrigger value="help">Help Center</TabsTrigger>
          <TabsTrigger value="tickets">My Tickets</TabsTrigger>
          <TabsTrigger value="contact">Contact Support</TabsTrigger>
          <TabsTrigger value="feedback">Feedback</TabsTrigger>
        </TabsList>

        <TabsContent value="help" className="mt-4 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help articles..." className="pl-9 h-10" />
          </div>
          <Card>
            <CardContent className="p-0">
              <ul className="divide-y">
                {helpArticles
                  .filter((a) => `${a.title} ${a.category}`.toLowerCase().includes(q.toLowerCase()))
                  .map((a) => (
                    <li key={a.id} className="p-4 flex items-center justify-between gap-3 hover:bg-muted/30 cursor-pointer">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{a.title}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{a.category}</div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </li>
                  ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tickets" className="mt-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">My tickets</CardTitle></CardHeader>
            <CardContent className="p-0">
              {tickets.length === 0 ? (
                <EmptyState icon={LifeBuoy} title="No tickets yet" description="Open a ticket if you need help." />
              ) : (
                <ul className="divide-y">
                  {tickets.map((t) => (
                    <li key={t.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{t.subject}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 capitalize">
                          #{t.id.toUpperCase()} • {t.category} • {t.messages} messages • updated {new Date(t.updated_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="outline" className={`${STATUS_CLS[t.status]} capitalize font-normal`}>{t.status}</Badge>
                        <Button size="sm" variant="outline">Open</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contact" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Contact support</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div><Label>Subject</Label><Input placeholder="Briefly describe the issue" /></div>
                <div>
                  <Label>Category</Label>
                  <select className="w-full h-10 rounded-md border bg-background px-3 text-sm">
                    <option>Billing</option><option>Moderation</option><option>Technical</option><option>Account</option><option>Other</option>
                  </select>
                </div>
              </div>
              <div><Label>Message</Label><Textarea rows={6} placeholder="Tell us what happened, including steps to reproduce." /></div>
              <div className="flex justify-end"><Button><Send className="h-4 w-4 mr-1" /> Submit ticket</Button></div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Send feedback</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>What's on your mind?</Label>
                <Textarea rows={6} placeholder="Suggestions, bug reports, or anything we can do better." />
              </div>
              <div className="flex justify-end"><Button><Send className="h-4 w-4 mr-1" /> Send feedback</Button></div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
