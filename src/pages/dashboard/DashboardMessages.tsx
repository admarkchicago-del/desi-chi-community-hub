import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import EmptyState from "@/components/dashboard/EmptyState";
import { MessageSquare, Send, Search, Archive, Building2, Store, Briefcase, Calendar, Tag, MessageCircle } from "lucide-react";
import { mockThreads, type MessageThread } from "@/data/dashboardPhase3Mock";

const KIND_ICON: Record<MessageThread["context_kind"], any> = {
  business: Building2, marketplace: Store, job: Briefcase, event: Calendar, deal: Tag, general: MessageCircle,
};

export default function DashboardMessages() {
  const [activeId, setActiveId] = useState<string | null>(mockThreads[0]?.id ?? null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "unread" | "archived">("all");

  const threads = useMemo(() => mockThreads.filter((t) => {
    if (filter === "unread"  && t.unread === 0) return false;
    if (filter === "archived" && !t.archived)   return false;
    if (filter === "all"     && t.archived)     return false;
    if (q && !`${t.participant} ${t.context_label} ${t.last_message}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [q, filter]);

  const active = mockThreads.find((t) => t.id === activeId) ?? null;
  const totalUnread = mockThreads.reduce((a, t) => a + t.unread, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Messages & Enquiries</h1>
          <p className="text-sm text-muted-foreground">One inbox for all conversations across DesiHerald. {totalUnread > 0 && <Badge variant="secondary" className="ml-2">{totalUnread} unread</Badge>}</p>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] min-h-[560px]">
          {/* Thread list */}
          <div className="border-r bg-muted/20">
            <div className="p-3 border-b space-y-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search messages" className="pl-8 h-8" />
              </div>
              <div className="flex gap-1">
                {(["all", "unread", "archived"] as const).map((f) => (
                  <Button key={f} size="sm" variant={filter === f ? "default" : "ghost"} className="h-7 text-xs capitalize flex-1" onClick={() => setFilter(f)}>
                    {f}
                  </Button>
                ))}
              </div>
            </div>
            <ul className="divide-y max-h-[480px] overflow-auto">
              {threads.length === 0 && (
                <li className="p-6 text-center text-sm text-muted-foreground">No conversations.</li>
              )}
              {threads.map((t) => {
                const Icon = KIND_ICON[t.context_kind];
                return (
                  <li key={t.id}>
                    <button onClick={() => setActiveId(t.id)} className={`w-full text-left p-3 hover:bg-muted/50 ${activeId === t.id ? "bg-muted" : ""}`}>
                      <div className="flex items-start gap-2">
                        <div className="w-9 h-9 rounded-full bg-background border flex items-center justify-center text-xs font-medium shrink-0">
                          {t.participant.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <div className="font-medium truncate text-sm">{t.participant}</div>
                            {t.unread > 0 && <Badge className="h-4 min-w-4 px-1 text-[10px]">{t.unread}</Badge>}
                          </div>
                          <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1 mt-0.5">
                            <Icon className="h-3 w-3" />{t.context_label}
                          </div>
                          <div className="text-xs text-muted-foreground truncate mt-1">{t.last_message}</div>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Conversation */}
          <CardContent className="p-0 flex flex-col">
            {!active ? (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState icon={MessageSquare} title="Select a conversation" description="Pick a thread from the left to view it here." />
              </div>
            ) : (
              <>
                <div className="border-b p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{active.participant}</div>
                    <div className="text-xs text-muted-foreground truncate">{active.context_label}</div>
                  </div>
                  <Button variant="ghost" size="sm"><Archive className="h-4 w-4 mr-1" /> Archive</Button>
                </div>

                <div className="flex-1 p-4 space-y-3 bg-muted/10 overflow-auto">
                  <div className="flex justify-start">
                    <div className="bg-background border rounded-lg px-3 py-2 max-w-[75%]">
                      <p className="text-sm">{active.last_message}</p>
                      <div className="text-[10px] text-muted-foreground mt-1">{new Date(active.last_at).toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <div className="bg-primary text-primary-foreground rounded-lg px-3 py-2 max-w-[75%]">
                      <p className="text-sm">Thanks for reaching out — getting back to you shortly.</p>
                      <div className="text-[10px] opacity-80 mt-1">Just now</div>
                    </div>
                  </div>
                </div>

                <div className="border-t p-3 flex items-end gap-2">
                  <Textarea placeholder="Write a reply..." className="min-h-[44px] resize-none" />
                  <Button size="sm"><Send className="h-4 w-4" /></Button>
                </div>
              </>
            )}
          </CardContent>
        </div>
      </Card>
    </div>
  );
}
