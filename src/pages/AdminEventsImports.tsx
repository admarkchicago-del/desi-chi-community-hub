import { useState } from "react";
import Papa from "papaparse";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { FileSpreadsheet, Calendar, Link2, FileDown, Upload, AlertTriangle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { stageImport } from "@/lib/events/activation";
import { eventErrorMessage } from "@/lib/events/workflow";

const BATCH_LIMIT = 200;

export default function AdminEventsImports() {
  const { user } = useAuth();
  const [tab, setTab] = useState("csv");
  const [csvRows, setCsvRows] = useState<any[]>([]);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ created: number; skipped: number; duplicates_flagged: number; failed: { row: number; title: string; error: string }[] } | null>(null);
  const dailyLimit = BATCH_LIMIT;

  const handleCsv = (file: File) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setCsvRows(results.data as any[]);
        setResult(null);
        toast.success(`Parsed ${results.data.length} rows`);
      },
      error: (err) => toast.error(err.message),
    });
  };

  const importCsv = async () => {
    if (!user) return toast.error("Sign in required");
    setImporting(true);
    const rows = csvRows.slice(0, BATCH_LIMIT).map((r) => ({
      title: r.title || r.Title || "Untitled",
      description: r.description ?? r.Description ?? null,
      starts_at: r.starts_at ?? r.start ?? null,
      ends_at: r.ends_at ?? r.end ?? null,
      city: r.city ?? r.City ?? null,
      state: r.state ?? r.State ?? null,
      location: r.location ?? r.venue ?? null,
      external_url: r.external_url ?? r.url ?? null,
      category: r.category ?? "community",
      organizer_name: r.organizer ?? r.organizer_name ?? null,
      organizer_email: r.organizer_email ?? null,
    }));
    try {
      const res = await stageImport(rows, "csv");
      // Partial success: each failed row is reported separately with a minimal reason.
      const failed = (Array.isArray(res.results) ? res.results : [])
        .filter((r: any) => r && r.ok === false && Number.isInteger(r.index))
        .map((r: any) => ({ row: r.index + 1, title: String(rows[r.index]?.title ?? "Untitled"), error: typeof r.error === "string" ? r.error : "This event could not be imported." }));
      setResult({ created: res.created, skipped: res.skipped, duplicates_flagged: res.duplicates_flagged, failed });
      toast.success(`${res.created} events staged as drafts`, {
        description: `${res.skipped ? `${res.skipped} not imported — see each row below. ` : ""}${res.duplicates_flagged ? `${res.duplicates_flagged} flagged as possible duplicates. ` : ""}Nothing is published until it passes review.`,
      });
      setCsvRows([]);
    } catch (e) {
      toast.error(eventErrorMessage(e));
    } finally {
      setImporting(false);
    }
  };


  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header />
      <main className="container py-8">
        <h1 className="text-2xl md:text-3xl font-bold mb-2">Reviewed event imports</h1>
        <p className="text-muted-foreground mb-4">
          Import events from CSV. Every imported event is staged as a draft, attributed to the import,
          and checked for duplicates — nothing goes live without passing review.
        </p>

        <div className="mb-6 flex flex-wrap gap-2">
          <Badge variant="outline">Up to {dailyLimit} events per batch</Badge>
          <Badge variant="secondary">Imported events stay unpublished until approved</Badge>
          <Badge variant="secondary">Duplicates are flagged automatically</Badge>
        </div>

        {result && (
          <div className="mb-6 rounded-2xl border p-4 text-sm space-y-2">
            <div className="font-semibold">Last import</div>
            <div className="flex flex-wrap gap-3 text-muted-foreground">
              <span>{result.created} staged as drafts</span>
              <span>{result.duplicates_flagged} possible duplicates</span>
              <span>{result.skipped} skipped</span>
            </div>
            {result.failed.length > 0 && (
              <ul aria-label="Events that were not imported" className="text-xs text-destructive space-y-1">
                {result.failed.map((r) => (
                  <li key={r.row} className="flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />Row {r.row} ({r.title}): {r.error}</li>
                ))}
              </ul>
            )}
          </div>
        )}


        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="csv"><FileSpreadsheet className="h-4 w-4 mr-1" /> CSV</TabsTrigger>
            <TabsTrigger value="gcal"><Calendar className="h-4 w-4 mr-1" /> Google Calendar</TabsTrigger>
            <TabsTrigger value="ical"><FileDown className="h-4 w-4 mr-1" /> iCal</TabsTrigger>
            <TabsTrigger value="facebook"><Link2 className="h-4 w-4 mr-1" /> Facebook</TabsTrigger>
          </TabsList>

          <TabsContent value="csv" className="mt-6 space-y-4">
            <div className="rounded-2xl border bg-card p-5">
              <h2 className="font-semibold mb-2">Upload CSV</h2>
              <p className="text-sm text-muted-foreground mb-3">
                Required columns: <code>title</code>, <code>starts_at</code>. Optional: <code>description, ends_at, city, location, category</code>.
              </p>
              <Input type="file" accept=".csv" onChange={(e) => e.target.files?.[0] && handleCsv(e.target.files[0])} />
            </div>

            {csvRows.length > 0 && (
              <div className="rounded-2xl border bg-card">
                <div className="p-4 border-b flex items-center justify-between">
                  <h3 className="font-semibold">Preview ({csvRows.length} rows)</h3>
                  <Button onClick={importCsv} disabled={importing}>
                    <Upload className="h-4 w-4 mr-1" /> Stage as drafts
                  </Button>
                </div>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 sticky top-0">
                      <tr>
                        {Object.keys(csvRows[0]).map((k) => (
                          <th key={k} className="p-2 text-left">{k}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {csvRows.slice(0, 10).map((r, i) => (
                        <tr key={i} className="border-t">
                          {Object.keys(csvRows[0]).map((k) => (
                            <td key={k} className="p-2">{String(r[k] ?? "")}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {csvRows.length > 10 && (
                    <div className="p-2 text-xs text-center text-muted-foreground">…and {csvRows.length - 10} more</div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="gcal" className="mt-6">
            <ComingSoon name="Google Calendar" description="Connect a Google Calendar to import events on a schedule." />
          </TabsContent>
          <TabsContent value="ical" className="mt-6">
            <ComingSoon name="iCal" description="Paste an iCal/.ics feed URL to import events." />
          </TabsContent>
          <TabsContent value="facebook" className="mt-6">
            <ComingSoon name="Facebook event" description="Paste a public Facebook event URL to import." />
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}

function ComingSoon({ name, description }: { name: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed bg-muted/30 p-8 text-center">
      <h3 className="font-semibold">{name} import</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">{description}</p>
      <Badge variant="outline" className="mt-3">Coming soon</Badge>
    </div>
  );
}
