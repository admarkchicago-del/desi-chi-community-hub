import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Camera, Check, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";

const ROLES = [
  { id: "business_owner", label: "Business Owner",      desc: "Manage a business profile, deals, and jobs." },
  { id: "marketplace_seller", label: "Marketplace Seller", desc: "Post and sell items in the classifieds." },
  { id: "content_creator", label: "Content Creator",     desc: "Upload reels and short-form content." },
  { id: "video_creator",  label: "Video Creator",        desc: "Submit long-form videos to DesiHerald TV." },
  { id: "event_organizer", label: "Event Organizer",     desc: "Submit and manage events." },
  { id: "employer",       label: "Employer",             desc: "Post jobs and review applicants." },
  { id: "deal_merchant",  label: "Deal Merchant",        desc: "Create promotions and coupons." },
  { id: "news_contributor", label: "News Contributor",   desc: "Submit stories for editorial review." },
];

const INTERESTS = ["Food", "Festivals", "Bollywood", "Cricket", "Yoga", "Technology", "Real Estate", "Education", "Music", "Family"];

export default function MyProfile() {
  const { user } = useAuth();
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Chicago");
  const [state, setStateField] = useState("IL");
  const [zip, setZip] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState<string[]>(["Food", "Festivals"]);
  const [roles, setRoles] = useState<Record<string, boolean>>({ business_owner: true });
  const [saving, setSaving] = useState(false);

  const tasks = [
    { id: "phone",     label: "Add phone number",     done: !!phone },
    { id: "city",      label: "Add city",             done: !!city },
    { id: "photo",     label: "Add profile photo",    done: false },
    { id: "interests", label: "Select interests",     done: interests.length > 0 },
    { id: "verify",    label: "Verify email",         done: !!user?.email_confirmed_at },
    { id: "roles",     label: "Add role preferences", done: Object.values(roles).some(Boolean) },
  ];
  const completion = Math.round((tasks.filter((t) => t.done).length / tasks.length) * 100);

  const onSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => { setSaving(false); toast.success("Profile saved"); }, 600);
  };

  const initials = (user?.email || "U").split(/[@.]/)[0].slice(0, 2).toUpperCase();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
        <p className="text-sm text-muted-foreground">Keep your account and roles up to date so DesiHerald can show the right tools.</p>
      </div>

      <Card>
        <CardContent className="p-4 md:p-5 flex items-center gap-4">
          <div className="relative">
            <Avatar className="h-16 w-16">
              <AvatarFallback className="bg-primary/10 text-primary text-lg">{initials}</AvatarFallback>
            </Avatar>
            <button type="button" className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow" aria-label="Change photo">
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold">{user?.user_metadata?.display_name || user?.email}</div>
            <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
            <div className="mt-2 flex items-center gap-2">
              <Progress value={completion} className="h-2 max-w-xs flex-1" />
              <span className="text-xs text-muted-foreground">{completion}% complete</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="basic">
        <TabsList>
          <TabsTrigger value="basic">Basic info</TabsTrigger>
          <TabsTrigger value="interests">Interests</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
          <TabsTrigger value="checklist">Checklist</TabsTrigger>
        </TabsList>

        <TabsContent value="basic">
          <Card>
            <form onSubmit={onSave}>
              <CardContent className="p-5 grid md:grid-cols-2 gap-4">
                <Field label="Full name" defaultValue={user?.user_metadata?.display_name as string ?? ""} />
                <Field label="Email" type="email" defaultValue={user?.email ?? ""} disabled />
                <Field label="Phone" value={phone} onChange={(v) => setPhone(v)} placeholder="(312) 555-0199" />
                <Field label="City" value={city} onChange={setCity} />
                <Field label="State" value={state} onChange={setStateField} />
                <Field label="Zip code" value={zip} onChange={setZip} />
                <div className="md:col-span-2">
                  <Label>Bio</Label>
                  <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell the community a bit about yourself…" className="mt-1.5" rows={3} />
                </div>
              </CardContent>
              <div className="border-t bg-muted/30 px-5 py-3 flex justify-end gap-2 sticky bottom-0">
                <Button type="submit" disabled={saving}><Save className="h-4 w-4 mr-1.5" />{saving ? "Saving…" : "Save changes"}</Button>
              </div>
            </form>
          </Card>
        </TabsContent>

        <TabsContent value="interests">
          <Card>
            <CardHeader><CardTitle className="text-base">Community interests</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {INTERESTS.map((i) => {
                const active = interests.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setInterests((arr) => active ? arr.filter((x) => x !== i) : [...arr, i])}
                    className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${active ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"}`}
                  >
                    {active && <Check className="h-3 w-3 inline mr-1" />}{i}
                  </button>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> What do you want to do on DesiHerald?</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-3">
              {ROLES.map((r) => (
                <div key={r.id} className="flex items-start justify-between gap-3 border rounded-lg p-3">
                  <div className="min-w-0">
                    <div className="font-medium text-sm">{r.label}</div>
                    <div className="text-xs text-muted-foreground">{r.desc}</div>
                  </div>
                  <Switch checked={!!roles[r.id]} onCheckedChange={(v) => setRoles((s) => ({ ...s, [r.id]: v }))} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="checklist">
          <Card>
            <CardHeader><CardTitle className="text-base">Profile completion checklist</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between border-b last:border-0 py-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className={`h-5 w-5 rounded-full border flex items-center justify-center ${t.done ? "bg-emerald-500 border-emerald-500 text-white" : "border-muted-foreground/40"}`}>
                      {t.done && <Check className="h-3 w-3" />}
                    </span>
                    <span className={t.done ? "line-through text-muted-foreground" : ""}>{t.label}</span>
                  </div>
                  <Badge variant={t.done ? "secondary" : "outline"} className="text-[11px]">{t.done ? "Done" : "Todo"}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, value, onChange, defaultValue, disabled, type, placeholder }: { label: string; value?: string; onChange?: (v: string) => void; defaultValue?: string; disabled?: boolean; type?: string; placeholder?: string; }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input
        type={type ?? "text"}
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        defaultValue={defaultValue}
        disabled={disabled}
        placeholder={placeholder}
        className="mt-1.5"
      />
    </div>
  );
}
