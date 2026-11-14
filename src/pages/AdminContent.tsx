import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import EntityManager, { EntityConfig } from "@/components/admin/EntityManager";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const dealsConfig: EntityConfig = {
  table: "deals",
  label: "deal",
  orderBy: "created_at",
  titleKey: "title",
  listFields: [
    { key: "title", label: "Title" },
    { key: "discount_label", label: "Discount" },
    { key: "status", label: "Status" },
    { key: "ends_at", label: "Ends" },
  ],
  fields: [
    { key: "title", label: "Title", type: "text", required: true },
    { key: "slug", label: "Slug", type: "text", required: true, placeholder: "summer-special" },
    { key: "discount_label", label: "Discount label", type: "text", placeholder: "20% OFF" },
    { key: "image", label: "Image URL", type: "url" },
    { key: "starts_at", label: "Starts at", type: "datetime" },
    { key: "ends_at", label: "Ends at", type: "datetime" },
    { key: "status", label: "Status", type: "select", default: "active", options: ["scheduled", "active", "expired", "archived"] },
    { key: "description", label: "Description", type: "textarea", fullWidth: true },
  ],
};

const eventsConfig: EntityConfig = {
  table: "events",
  label: "event",
  orderBy: "starts_at",
  titleKey: "title",
  listFields: [
    { key: "title", label: "Title" },
    { key: "starts_at", label: "Starts" },
    { key: "location", label: "Location" },
    { key: "status", label: "Status" },
  ],
  fields: [
    { key: "title", label: "Title", type: "text", required: true },
    { key: "slug", label: "Slug", type: "text", required: true },
    { key: "starts_at", label: "Starts at", type: "datetime", required: true },
    { key: "ends_at", label: "Ends at", type: "datetime" },
    { key: "location", label: "Location", type: "text" },
    { key: "city", label: "City", type: "text" },
    { key: "cover_image", label: "Cover image URL", type: "url" },
    { key: "status", label: "Status", type: "select", default: "published", options: ["draft", "published", "archived"] },
    { key: "description", label: "Description", type: "textarea", fullWidth: true },
  ],
};

const videosConfig: EntityConfig = {
  table: "videos",
  label: "video",
  orderBy: "published_at",
  titleKey: "title",
  listFields: [
    { key: "title", label: "Title" },
    { key: "url", label: "Link" },
    { key: "status", label: "Status" },
    { key: "published_at", label: "Published" },
  ],
  fields: [
    { key: "title", label: "Title", type: "text", required: true },
    { key: "url", label: "YouTube URL", type: "url", required: true },
    { key: "youtube_id", label: "YouTube ID", type: "text", placeholder: "dQw4w9WgXcQ" },
    { key: "thumbnail", label: "Thumbnail URL", type: "url" },
    { key: "published_at", label: "Published at", type: "datetime" },
    { key: "status", label: "Status", type: "select", default: "published", options: ["draft", "published", "archived"] },
    { key: "description", label: "Description", type: "textarea", fullWidth: true },
  ],
};

const newsConfig: EntityConfig = {
  table: "news_articles",
  label: "article",
  orderBy: "published_at",
  titleKey: "title",
  listFields: [
    { key: "title", label: "Title" },
    { key: "author", label: "Author" },
    { key: "status", label: "Status" },
    { key: "published_at", label: "Published" },
  ],
  fields: [
    { key: "title", label: "Title", type: "text", required: true },
    { key: "slug", label: "Slug", type: "text", required: true },
    { key: "author", label: "Author", type: "text" },
    { key: "cover_image", label: "Cover image URL", type: "url" },
    { key: "published_at", label: "Published at", type: "datetime" },
    { key: "status", label: "Status", type: "select", default: "published", options: ["draft", "published", "archived"] },
    { key: "excerpt", label: "Excerpt", type: "textarea", fullWidth: true },
    { key: "body", label: "Body", type: "textarea", fullWidth: true },
  ],
};

const AdminContent = () => {
  const navigate = useNavigate();
  const { user, isAdmin, loading } = useAuth();
  const [businesses, setBusinesses] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate("/auth?redirect=/admin/content", { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const { data } = await supabase.from("businesses").select("id,name").order("name");
      setBusinesses(data || []);
    })();
  }, [isAdmin]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background grid place-items-center">
        <div className="text-sm text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <ShieldAlert className="h-12 w-12 text-destructive mx-auto" />
          <h1 className="mt-4 text-2xl font-bold text-secondary">Admins only</h1>
          <p className="text-muted-foreground mt-2">You don't have access to this page.</p>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-6 md:py-10">
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-primary">Admin</span>
            <h1 className="text-2xl md:text-3xl font-bold text-secondary mt-1">Content Manager</h1>
            <p className="text-muted-foreground text-sm mt-1">Manage deals, events, videos, and news per business.</p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin"><ArrowLeft className="h-4 w-4" /> Moderation</Link>
          </Button>
        </div>

        <Tabs defaultValue="deals">
          <TabsList>
            <TabsTrigger value="deals">Deals</TabsTrigger>
            <TabsTrigger value="events">Events</TabsTrigger>
            <TabsTrigger value="videos">Videos</TabsTrigger>
            <TabsTrigger value="news">News</TabsTrigger>
          </TabsList>
          <TabsContent value="deals" className="mt-6"><EntityManager config={dealsConfig} businesses={businesses} /></TabsContent>
          <TabsContent value="events" className="mt-6"><EntityManager config={eventsConfig} businesses={businesses} /></TabsContent>
          <TabsContent value="videos" className="mt-6"><EntityManager config={videosConfig} businesses={businesses} /></TabsContent>
          <TabsContent value="news" className="mt-6"><EntityManager config={newsConfig} businesses={businesses} /></TabsContent>
        </Tabs>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default AdminContent;
