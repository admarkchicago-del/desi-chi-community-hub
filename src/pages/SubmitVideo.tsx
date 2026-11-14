import MediaUploadField from "@/components/media/MediaUploadField";
import { attachMedia } from "@/lib/media/client";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Tv, Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { videosApi, videoErrorMessage } from "@/lib/videos/api";
import { VIDEO_CATEGORIES, type VideoCategory } from "@/lib/videoCategories";

const CATEGORIES = VIDEO_CATEGORIES;

const schema = z.object({
  name: z.string().trim().min(2, "Your name is required").max(120),
  email: z.string().trim().email("Valid email required").max(255),
  phone: z.string().trim().max(40).optional(),
  channel: z.string().trim().max(120).optional(),
  title: z.string().trim().min(8, "Title must be at least 8 characters").max(160),
  category: z.string().min(1, "Pick a category"),
  videoUrl: z.string().trim().url("Must be a valid YouTube/Vimeo URL").max(500),
  description: z.string().trim().min(20, "Add a short description").max(2000),
  tags: z.string().trim().max(200).optional(),
  consent: z.literal(true, { errorMap: () => ({ message: "You must confirm to submit" }) }),
});

const SubmitVideo = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: "", email: "", phone: "", channel: "",
    title: "", category: "", videoUrl: "",
    description: "", tags: "",
    consent: false as boolean,
  });
  const set = (k: string, v: string | boolean) => setForm((p) => ({ ...p, [k]: v }));

  const [poster,setPoster]=useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message || "Please fix the form");
      return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("Please sign in to submit a video.");
      navigate(`/auth?redirect=${encodeURIComponent("/videos/submit")}`);
      return;
    }
    setSaving(true);
    try {
      const id = await videosApi.saveDraft(null, {
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category as VideoCategory,
        tags: (parsed.data.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
        video_url: parsed.data.videoUrl,
        channel_name: parsed.data.channel || undefined,
        source_type: "partner_contributor",
        submitter_name: parsed.data.name,
        submitter_email: parsed.data.email,
        submitter_phone: parsed.data.phone || undefined,
      });
      if(poster)await attachMedia(poster,id);
      await videosApi.submit(id);
      toast.success("Video submitted! Our editors will review within 1–2 business days.");
      navigate("/videos");
    } catch (err) {
      toast.error(videoErrorMessage(err, "We couldn't submit your video."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-6">
        <Link to="/videos" className="text-sm text-muted-foreground inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to DesiHeraldTV
        </Link>
        <h1 className="text-3xl md:text-4xl font-bold mt-3">Submit a Video</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          Share your video for DesiHeraldTV. Our editors review every submission and may follow up before publishing.
        </p>
      </section>

      <section className="container grid lg:grid-cols-[1fr_360px] gap-8 pb-12">
        <div className="rounded-2xl border border-border/60 bg-card p-6 md:p-8 space-y-6">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 1 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>1</span>
            About you
            <span className="h-px flex-1 bg-border" />
            <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 2 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>2</span>
            Video
            <span className="h-px flex-1 bg-border" />
            <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 3 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>3</span>
            Review
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <Label>Your name *</Label>
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Priya Sharma" />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label>Email *</Label>
                  <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" />
                </div>
                <div>
                  <Label>Phone (optional)</Label>
                  <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="(312) 555-0100" />
                </div>
              </div>
              <div>
                <Label>Channel / Creator name (optional)</Label>
                <Input value={form.channel} onChange={(e) => set("channel", e.target.value)} placeholder="e.g. DesiHerald TV" />
              </div>
              <div className="pt-2 flex justify-end">
                <Button onClick={() => setStep(2)}>Next: Video details</Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <Label>Video title *</Label>
                <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="A clear, descriptive title" />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label>Category *</Label>
                  <Select value={form.category} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Tags (comma-separated)</Label>
                  <Input value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="diwali, chicago, festival" />
                </div>
              </div>
              <div>
                <Label>Video URL (YouTube / Vimeo) *</Label>
                <Input value={form.videoUrl} onChange={(e) => set("videoUrl", e.target.value)} placeholder="https://youtube.com/watch?v=…" />
              </div>
              <div>
                <Label>Description *</Label>
                <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={8} placeholder="What is the video about? Who's featured? Any context viewers should know." />
              </div>
              <MediaUploadField label="Upload video poster" module="tv" role="thumbnail" value={poster} onChange={setPoster}/>
              <div className="pt-2 flex justify-between">
                <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                <Button onClick={() => setStep(3)}>Next: Review</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-primary">
                  {CATEGORIES.find((c) => c.slug === form.category)?.label || "Category"}
                </div>
                <h3 className="text-lg font-bold mt-1">{form.title || "Video title"}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  By {form.name || "—"}{form.channel ? ` · ${form.channel}` : ""}
                </p>
                <p className="text-sm mt-3 line-clamp-4">{form.description}</p>
                {form.videoUrl && (
                  <p className="text-xs text-primary mt-3 break-all">{form.videoUrl}</p>
                )}
              </div>

              <label className="flex items-start gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={form.consent}
                  onChange={(e) => set("consent", e.target.checked)}
                />
                <span>
                  I confirm I own or have rights to this video and grant DesiHerald permission to feature it on DesiHeraldTV.
                  I understand editors may decline or edit the submission.
                </span>
              </label>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                <Button variant="hero" onClick={submit} disabled={saving}><Check className="h-4 w-4" /> {saving ? "Submitting…" : "Submit for review"}</Button>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" />
              <h3 className="font-bold">Tips for a strong submission</h3>
            </div>
            <ul className="mt-3 text-sm text-muted-foreground space-y-2 list-disc pl-5">
              <li>Use a clear, descriptive title.</li>
              <li>Make sure the video is publicly accessible.</li>
              <li>Add context: who, what, where, when.</li>
              <li>High-quality audio and visuals get featured faster.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-primary" />
              <h3 className="font-bold">Editorial review</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              We typically respond within 1–2 business days. Time-sensitive submissions are prioritized.
            </p>
          </div>
        </aside>
      </section>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default SubmitVideo;
