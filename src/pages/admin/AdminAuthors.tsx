import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { User } from "lucide-react";

type AuthorRow = {
  id: string;
  name: string;
  total: number;
  published: number;
  draft: number;
  last_published_at: string | null;
};

export default function AdminAuthors() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AuthorRow[]>([]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("news_articles")
        .select("author,status,published_at")
        .not("author", "is", null)
        .limit(2000);
      const map = new Map<string, AuthorRow>();
      ((data as any[]) || []).forEach((a) => {
        const name = (a.author || "Unknown").trim() || "Unknown";
        const cur = map.get(name) || { id: name, name, total: 0, published: 0, draft: 0, last_published_at: null };
        cur.total += 1;
        if (a.status === "published") cur.published += 1; else cur.draft += 1;
        if (a.published_at && (!cur.last_published_at || a.published_at > cur.last_published_at)) {
          cur.last_published_at = a.published_at;
        }
        map.set(name, cur);
      });
      setRows(Array.from(map.values()).sort((a, b) => b.total - a.total));
      setLoading(false);
    })();
  }, []);

  const totals = useMemo(() => ({
    authors: rows.length,
    articles: rows.reduce((s, r) => s + r.total, 0),
    published: rows.reduce((s, r) => s + r.published, 0),
  }), [rows]);

  const columns: Column<AuthorRow>[] = [
    {
      key: "name", label: "Author",
      render: (r) => (
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold uppercase">
            {r.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
          </div>
          <span className="font-medium">{r.name}</span>
        </div>
      ),
    },
    { key: "total", label: "Articles", render: (r) => <span className="font-mono">{r.total}</span> },
    { key: "published", label: "Published", render: (r) => <span className="font-mono text-emerald-600">{r.published}</span> },
    { key: "draft", label: "Draft", render: (r) => <span className="font-mono text-muted-foreground">{r.draft}</span> },
    { key: "last_published_at", label: "Last published", render: (r) => r.last_published_at ? new Date(r.last_published_at).toLocaleDateString() : "—" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Authors</h1>
        <p className="text-sm text-muted-foreground">Editorial contributors aggregated from published news.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Authors", value: totals.authors },
          { label: "Articles", value: totals.articles },
          { label: "Published", value: totals.published },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
              <User className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="mt-2 text-2xl font-semibold">{s.value}</div>
          </Card>
        ))}
      </div>

      <AdminDataTable rows={rows} columns={columns} loading={loading} searchKeys={["name"] as any} empty="No authors yet." />
    </div>
  );
}
