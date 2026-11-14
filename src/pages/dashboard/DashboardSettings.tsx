import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Shield, KeyRound, Bell, Eye, Trash2, Smartphone, Mail, Globe } from "lucide-react";

export default function DashboardSettings() {
  const [twoFA, setTwoFA] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Account, security, login methods, privacy, and preferences.</p>
      </div>

      <Tabs defaultValue="account">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="privacy">Privacy</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="danger">Danger Zone</TabsTrigger>
        </TabsList>

        {/* Account */}
        <TabsContent value="account" className="mt-4 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Account details</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div><Label>Display name</Label><Input defaultValue="Aarav Mehta" /></div>
                <div><Label>Username</Label><Input defaultValue="aarav.m" /></div>
                <div><Label>Email</Label><Input type="email" defaultValue="aarav@example.com" /></div>
                <div><Label>Phone</Label><Input defaultValue="+1 (312) 555-0100" /></div>
              </div>
              <div className="flex justify-end"><Button>Save changes</Button></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Connected logins</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {[
                { name: "Email & password", icon: Mail, connected: true },
                { name: "Google",           icon: Globe, connected: true },
                { name: "Phone OTP",        icon: Smartphone, connected: false },
              ].map((p) => (
                <div key={p.name} className="flex items-center justify-between border rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2"><p.icon className="h-4 w-4 text-muted-foreground" />{p.name}</div>
                  {p.connected
                    ? <Badge variant="secondary">Connected</Badge>
                    : <Button size="sm" variant="outline">Connect</Button>}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security */}
        <TabsContent value="security" className="mt-4 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base inline-flex items-center gap-2"><KeyRound className="h-4 w-4" /> Password</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div><Label>Current password</Label><Input type="password" /></div>
                <div></div>
                <div><Label>New password</Label><Input type="password" /></div>
                <div><Label>Confirm new password</Label><Input type="password" /></div>
              </div>
              <div className="flex justify-end"><Button>Update password</Button></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base inline-flex items-center gap-2"><Shield className="h-4 w-4" /> Two-factor authentication</CardTitle></CardHeader>
            <CardContent className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">{twoFA ? "Enabled — required at every sign-in." : "Add an extra layer of security with TOTP."}</div>
              <Switch checked={twoFA} onCheckedChange={setTwoFA} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Active sessions</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {[
                { device: "Chrome on macOS",   where: "Chicago, IL",  current: true },
                { device: "iPhone 15",         where: "Chicago, IL",  current: false },
                { device: "Safari on iPad",    where: "Naperville, IL", current: false },
              ].map((s, i) => (
                <div key={i} className="flex items-center justify-between border rounded-lg px-3 py-2">
                  <div>
                    <div className="font-medium text-sm">{s.device} {s.current && <Badge variant="secondary" className="ml-1">This device</Badge>}</div>
                    <div className="text-xs text-muted-foreground">{s.where}</div>
                  </div>
                  {!s.current && <Button size="sm" variant="ghost">Sign out</Button>}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base inline-flex items-center gap-2"><Bell className="h-4 w-4" /> Notification preferences</CardTitle><CardDescription>Choose what you want to be notified about.</CardDescription></CardHeader>
            <CardContent className="space-y-1">
              {[
                "New messages & enquiries",
                "Listing approval & moderation updates",
                "Job application status changes",
                "Event ticket reminders",
                "Deal expirations & redemptions",
                "Promotions & boost performance",
                "Weekly digest",
                "Marketing emails",
              ].map((label, i) => (
                <div key={label} className="flex items-center justify-between py-2">
                  <div className="text-sm">{label}</div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">Email</span><Switch defaultChecked={i < 5} />
                    <span className="text-xs text-muted-foreground">Push</span><Switch defaultChecked={i < 3} />
                    {i !== 7 && <><span className="text-xs text-muted-foreground">SMS</span><Switch defaultChecked={i < 2} /></>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Privacy */}
        <TabsContent value="privacy" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base inline-flex items-center gap-2"><Eye className="h-4 w-4" /> Privacy</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              {[
                ["Show my profile to public",      true],
                ["Allow messages from non-contacts", true],
                ["Show my activity on listings",   false],
                ["Personalized recommendations",    true],
                ["Share usage analytics",           true],
              ].map(([label, on]) => (
                <div key={label as string} className="flex items-center justify-between py-2">
                  <div className="text-sm">{label}</div>
                  <Switch defaultChecked={on as boolean} />
                </div>
              ))}
              <Separator className="my-3" />
              <Button variant="outline" size="sm">Download my data</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences */}
        <TabsContent value="preferences" className="mt-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Preferences</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-3">
              <div><Label>Language</Label><Input defaultValue="English (US)" /></div>
              <div><Label>Timezone</Label><Input defaultValue="America/Chicago" /></div>
              <div><Label>Default city</Label><Input defaultValue="Chicago, IL" /></div>
              <div><Label>Currency</Label><Input defaultValue="USD" /></div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Danger */}
        <TabsContent value="danger" className="mt-4">
          <Card className="border-rose-500/40">
            <CardHeader><CardTitle className="text-base text-rose-700 inline-flex items-center gap-2"><Trash2 className="h-4 w-4" /> Danger zone</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm">Deactivate account</div>
                  <div className="text-xs text-muted-foreground">Temporarily hide your profile and listings.</div>
                </div>
                <Button variant="outline">Deactivate</Button>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm text-rose-700">Delete account</div>
                  <div className="text-xs text-muted-foreground">Permanently delete your account and data. This cannot be undone.</div>
                </div>
                <Button variant="destructive">Delete</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
