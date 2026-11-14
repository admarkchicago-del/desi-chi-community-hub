import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Newspaper, CalendarDays, Youtube, Tag, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Props = { businessId: string; businessName: string };

type Article = { id: string; slug: string; title: string; excerpt: string | null; cover_image: string | null; published_at: string };
type EventRow = { id: string; slug: string; title: string; cover_image: string | null; starts_at: string; location: string | null };
type Video = { id: string; title: string; url: string; thumbnail: string | null; youtube_id: string | null };
type Deal = { id: string; slug: string; title: string; description: string | null; image: string | null; discount_label: string | null; ends_at: string | null };

function ytThumb(v: Video) {
  if (v.thumbnail) return v.thumbnail;
  if (v.youtube_id) return `https://img.youtube.com/vi/${v.youtube_id}/hqdefault.jpg`;
  return null;
}

const SectionHeader = ({ icon: Icon, title, eyebrow }: { icon: any; title: string; eyebrow: string }) => (
  <div className="flex items-center justify-between mb-4">
    <div>
      <div className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</div>
      <h2 className="text-xl md:text-2xl font-bold text-secondary flex items-center gap-2 mt-1">
        <Icon className="h-5 w-5 text-primary" /> {title}
      </h2>
    </div>
  </div>
);

export default function BusinessCommunityLayer({ businessId, businessName }: Props) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);

  useEffect(() => {
    (async () => {
      const nowIso = new Date().toISOString();
      const [a, e, v, d] = await Promise.all([
        supabase.from("news_articles").select("id,slug,title,excerpt,cover_image,published_at")
          .eq("business_id", businessId).eq("status", "published")
          .order("published_at", { ascending: false }).limit(3),
        supabase.from("events").select("id,slug,title,cover_image,starts_at,location")
          .eq("business_id", businessId).eq("status", "published")
          .gte("starts_at", nowIso).order("starts_at", { ascending: true }).limit(4),
        supabase.from("videos").select("id,title,url,thumbnail,youtube_id")
          .eq("business_id", businessId).eq("status", "published")
          .order("published_at", { ascending: false }).limit(3),
        supabase.from("deals").select("id,slug,title,description,image,discount_label,ends_at")
          .eq("business_id", businessId).in("status", ["active", "scheduled"])
          .order("created_at", { ascending: false }).limit(4),
      ]);
      setArticles((a.data as Article[]) || []);
      setEvents((e.data as EventRow[]) || []);
      setVideos((v.data as Video[]) || []);
      setDeals((d.data as Deal[]) || []);
    })();
  }, [businessId]);

  const hasAny = articles.length || events.length || videos.length || deals.length;
  if (!hasAny) return null;

  return (
    <div className="space-y-10 pt-2">
      {deals.length > 0 && (
        <section>
          <SectionHeader icon={Tag} eyebrow="Current Promotions" title={`Deals from ${businessName}`} />
          <div className="grid sm:grid-cols-2 gap-4">
            {deals.map((d) => (
              <Link key={d.id} to={`/deals#${d.slug}`} className="group flex gap-3 bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
                {d.image && <img src={d.image} alt={d.title} className="w-28 h-28 object-cover shrink-0" loading="lazy" />}
                <div className="p-3 min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-secondary text-sm group-hover:text-primary line-clamp-2">{d.title}</h3>
                    {d.discount_label && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-primary text-primary-foreground shrink-0">{d.discount_label}</span>}
                  </div>
                  {d.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{d.description}</p>}
                  {d.ends_at && <p className="text-[11px] text-muted-foreground mt-2">Ends {new Date(d.ends_at).toLocaleDateString()}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section>
          <SectionHeader icon={CalendarDays} eyebrow="Upcoming Events" title="Don't miss out" />
          <div className="grid sm:grid-cols-2 gap-4">
            {events.map((e) => (
              <Link key={e.id} to={`/events#${e.slug}`} className="group flex gap-3 bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
                {e.cover_image && <img src={e.cover_image} alt={e.title} className="w-28 h-28 object-cover shrink-0" loading="lazy" />}
                <div className="p-3 min-w-0 flex-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    {new Date(e.starts_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </div>
                  <h3 className="font-semibold text-secondary text-sm mt-1 group-hover:text-primary line-clamp-2">{e.title}</h3>
                  {e.location && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{e.location}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {articles.length > 0 && (
        <section>
          <SectionHeader icon={Newspaper} eyebrow="Related Articles" title="In the news" />
          <div className="grid sm:grid-cols-3 gap-4">
            {articles.map((a) => (
              <Link key={a.id} to={`/news/${a.slug}`} className="group bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
                {a.cover_image && <div className="aspect-[16/10] overflow-hidden"><img src={a.cover_image} alt={a.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" loading="lazy" /></div>}
                <div className="p-3">
                  <h3 className="font-semibold text-secondary text-sm group-hover:text-primary line-clamp-2">{a.title}</h3>
                  {a.excerpt && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.excerpt}</p>}
                  <span className="text-[11px] text-primary font-semibold mt-2 inline-flex items-center gap-1">Read <ArrowRight className="h-3 w-3" /></span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {videos.length > 0 && (
        <section>
          <SectionHeader icon={Youtube} eyebrow="Related Videos" title="Watch & explore" />
          <div className="grid sm:grid-cols-3 gap-4">
            {videos.map((v) => {
              const thumb = ytThumb(v);
              return (
                <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="group bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
                  {thumb && (
                    <div className="aspect-video overflow-hidden relative">
                      <img src={thumb} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" loading="lazy" />
                      <div className="absolute inset-0 grid place-items-center">
                        <div className="h-12 w-12 rounded-full bg-primary/95 text-primary-foreground grid place-items-center shadow-elevated">
                          <Youtube className="h-5 w-5" />
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="p-3">
                    <h3 className="font-semibold text-secondary text-sm group-hover:text-primary line-clamp-2">{v.title}</h3>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
