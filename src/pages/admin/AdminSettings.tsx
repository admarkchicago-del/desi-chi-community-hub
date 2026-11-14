import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Settings as SettingsIcon, Palette, Bell, ShieldCheck } from "lucide-react";

type Prefs = {
  density: "comfortable" | "compact";
  defaultLanding: "/admin" | "/admin/my-work" | "/admin/moderation";
  desktopNotifications: boolean;
  soundAlerts: boolean;
  autoAssignToMe: boolean;
  moderationRiskThreshold: "low" | "medium" | "high";
  brandLine: string;
};

const DEFAULTS: Prefs = {
  density: "comfortable",
  defaultLanding: "/admin",
  desktopNotifications: false,
  soundAlerts: false,
  autoAssignToMe: false,
  moderationRiskThreshold: "medium",
  brandLine: "DesiHerald — Admin",
};

const KEY = "desiherald.admin.settings";

export default function AdminSettings() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setPrefs({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {}
  }, []);

  const save = () => {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    toast.success("Settings saved");
  };

  const reset = () => { setPrefs(DEFAULTS); localStorage.removeItem(KEY); toast.success("Reset to defaults"); };

  const Row = ({ label, hint, children }: any) => (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-border last:border-b-0">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <SettingsIcon className="h-5 w-5 text-primary" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">Workspace preferences for the admin console. Stored per browser.</p>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex items-center gap-2 mb-2"><Palette className="h-4 w-4 text-muted-foreground" /><div className="text-sm font-semibold">Workspace</div></div>
        <Row label="Brand line" hint="Shown in the sidebar header">
          <Input value={prefs.brandLine} onChange={(e) => setPrefs({ ...prefs, brandLine: e.target.value })} className="w-64" />
        </Row>
        <Row label="Table density">
          <Select value={prefs.density} onValueChange={(v: any) => setPrefs({ ...prefs, density: v })}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="comfortable">Comfortable</SelectItem>
              <SelectItem value="compact">Compact</SelectItem>
            </SelectContent>
          </Select>
        </Row>
        <Row label="Default landing page" hint="Where the admin opens on sign-in">
          <Select value={prefs.defaultLanding} onValueChange={(v: any) => setPrefs({ ...prefs, defaultLanding: v })}>
            <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="/admin">Command Center</SelectItem>
              <SelectItem value="/admin/my-work">My Work</SelectItem>
              <SelectItem value="/admin/moderation">Moderation Queue</SelectItem>
            </SelectContent>
          </Select>
        </Row>
      </Card>

      <Card className="p-4">
        <div className="flex items-center gap-2 mb-2"><Bell className="h-4 w-4 text-muted-foreground" /><div className="text-sm font-semibold">Notifications</div></div>
        <Row label="Desktop notifications" hint="Browser push for new assignments">
          <Switch checked={prefs.desktopNotifications} onCheckedChange={(v) => setPrefs({ ...prefs, desktopNotifications: v })} />
        </Row>
        <Row label="Sound alerts" hint="Play a tone when items hit the moderation queue">
          <Switch checked={prefs.soundAlerts} onCheckedChange={(v) => setPrefs({ ...prefs, soundAlerts: v })} />
        </Row>
      </Card>

      <Card className="p-4">
        <div className="flex items-center gap-2 mb-2"><ShieldCheck className="h-4 w-4 text-muted-foreground" /><div className="text-sm font-semibold">Workflow</div></div>
        <Row label="Auto-assign moderation to me" hint="Newly opened items will be claimed automatically">
          <Switch checked={prefs.autoAssignToMe} onCheckedChange={(v) => setPrefs({ ...prefs, autoAssignToMe: v })} />
        </Row>
        <Row label="Risk flagging sensitivity" hint="How aggressive the spam/quality flags are">
          <Select value={prefs.moderationRiskThreshold} onValueChange={(v: any) => setPrefs({ ...prefs, moderationRiskThreshold: v })}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="low">Low — fewer flags</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="high">High — flag more</SelectItem>
            </SelectContent>
          </Select>
        </Row>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={reset}>Reset</Button>
        <Button variant="hero" onClick={save}>Save changes</Button>
      </div>
    </div>
  );
}
