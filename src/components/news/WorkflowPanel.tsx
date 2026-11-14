import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  newsLifecycle, NEWS_STATE_LABELS, type NewsEditorialState,
} from "@/lib/news/lifecycle";
import {
  workflowActions, blockingIssues, consoleErrorMessage, copyToClipboard,
  newsPublicUrl, newsPublicPath, type NewsCaps, type ConsoleArticle, type WorkflowActionKey,
} from "@/lib/news/console";

/**
 * The workflow controller. Every button here calls a server-authoritative RPC —
 * the client never writes editorial_state, timestamps or actor columns.
 */

type NoteDialog = {
  action: Extract<WorkflowActionKey, "return" | "reject" | "correct" | "archive">;
  title: string;
  description: string;
  required: boolean;
  label: string;
};

const NOTE_DIALOGS: Record<NoteDialog["action"], Omit<NoteDialog, "action">> = {
  return: {
    title: "Return for changes",
    description: "The story goes back to Draft and the author can edit it again. Your feedback is saved to the editorial record.",
    required: true,
    label: "What needs to change?",
  },
  reject: {
    title: "Reject this story",
    description: "The story is declined. The author keeps the draft and can read your reason.",
    required: true,
    label: "Reason for rejection",
  },
  correct: {
    title: "Log a correction",
    description: "Records a correction against the published story for traceability.",
    required: false,
    label: "Correction note",
  },
  archive: {
    title: "Archive this story",
    description: "The story is removed from public surfaces. Its history and analytics are kept and an editor can restore it later.",
    required: false,
    label: "Reason (optional)",
  },
};

export default function WorkflowPanel({
  article,
  caps,
  onChanged,
  onPublished,
  onAssign,
  compact = false,
}: {
  article: ConsoleArticle & { id: string; editorial_state: NewsEditorialState };
  caps: NewsCaps;
  onChanged: () => void;
  onPublished?: () => void;
  onAssign?: () => void;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [noteDialog, setNoteDialog] = useState<NoteDialog | null>(null);
  const [note, setNote] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("");
  const [blockers, setBlockers] = useState<string[] | null>(null);
  const [pendingAfterBlockers, setPendingAfterBlockers] = useState<WorkflowActionKey | null>(null);

  const actions = workflowActions(article.editorial_state, caps);
  const publicPath = newsPublicPath(article);
  const publicUrl = newsPublicUrl(article);

  const run = async (fn: () => Promise<unknown>, success: string, published = false) => {
    setBusy(true);
    try {
      await fn();
      toast.success(success);
      onChanged();
      if (published) onPublished?.();
    } catch (e) {
      toast.error(consoleErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const guard = (key: WorkflowActionKey): boolean => {
    const issues = blockingIssues(article);
    if (issues.length === 0) return true;
    setBlockers(issues.map((i) => i.label));
    setPendingAfterBlockers(key);
    return false;
  };

  const act = (key: WorkflowActionKey) => {
    switch (key) {
      case "preview":
        navigate(`/dashboard/news/${article.id}/preview`);
        return;
      case "assign":
        onAssign?.();
        return;
      case "submit":
        if (!guard("submit")) return;
        return run(() => newsLifecycle.submitForReview(article.id), "Submitted for review");
      case "approve":
        if (!guard("approve")) return;
        return run(() => newsLifecycle.approve(article.id), "Approved");
      case "publish":
        if (!guard("publish")) return;
        return run(() => newsLifecycle.publish(article.id), "Published", true);
      case "schedule":
      case "reschedule":
        setScheduleAt(
          article.scheduled_at
            ? toLocalInput(article.scheduled_at)
            : toLocalInput(new Date(Date.now() + 3600_000).toISOString()),
        );
        setScheduleOpen(true);
        return;
      case "cancel_schedule":
        return run(() => newsLifecycle.cancelSchedule(article.id), "Schedule cancelled — the story is back to Approved");
      case "restore":
        return run(() => newsLifecycle.returnToDraft(article.id, "Restored from archive"), "Restored as a draft");
      case "view_live":
        if (publicPath) window.open(publicPath, "_blank", "noopener");
        return;
      case "copy_url":
        if (publicUrl) copyToClipboard(publicUrl).then((ok) => ok ? toast.success("Public URL copied") : toast.error("Could not copy"));
        return;
      case "performance":
        navigate(`/admin/news-analytics?article=${article.id}`);
        return;
      case "newsletter":
        navigate(`/admin/news-audience?article=${article.id}`);
        return;
      case "return":
      case "reject":
      case "correct":
      case "archive":
        setNote("");
        setNoteDialog({ action: key, ...NOTE_DIALOGS[key] });
        return;
    }
  };

  const submitNote = async () => {
    if (!noteDialog) return;
    if (noteDialog.required && note.trim().length < 5) {
      toast.error("Please write at least a sentence of feedback.");
      return;
    }
    const a = noteDialog.action;
    setNoteDialog(null);
    if (a === "return") return run(() => newsLifecycle.returnToDraft(article.id, note.trim()), "Returned to the author with feedback");
    if (a === "reject") return run(() => newsLifecycle.reject(article.id, note.trim()), "Story rejected");
    if (a === "correct") return run(() => newsLifecycle.updatePublished(article.id, note.trim() || undefined), "Correction logged");
    return run(() => newsLifecycle.archive(article.id, note.trim() || undefined), "Story archived");
  };

  const submitSchedule = async () => {
    const when = new Date(scheduleAt);
    if (isNaN(when.getTime())) { toast.error("Pick a valid date and time."); return; }
    if (when.getTime() < Date.now()) { toast.error("Pick a time in the future."); return; }
    setScheduleOpen(false);
    await run(() => newsLifecycle.schedule(article.id, when.toISOString()), "Scheduled");
  };

  return (
    <section aria-label="Workflow actions" className="space-y-2">
      {!compact && (
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">Workflow actions</h3>
          <Badge variant="outline">{NEWS_STATE_LABELS[article.editorial_state]}</Badge>
        </div>
      )}

      {actions.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          You do not have permission to move this story from {NEWS_STATE_LABELS[article.editorial_state]}.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <Button
              key={a.key}
              size="sm"
              variant={a.tone === "default" ? "default" : a.tone}
              disabled={busy}
              title={a.hint}
              onClick={() => act(a.key)}
            >
              {a.label}
            </Button>
          ))}
        </div>
      )}

      {!compact && actions.length > 0 && (
        <ul className="text-xs text-muted-foreground space-y-0.5">
          {actions.filter((a) => a.primary || a.key === "schedule" || a.key === "return").map((a) => (
            <li key={a.key}><span className="font-medium text-foreground">{a.label}</span> — {a.hint}</li>
          ))}
        </ul>
      )}

      {article.editorial_state === "scheduled" && article.scheduled_at && (
        <p className="text-xs text-muted-foreground">
          Scheduled for <strong>{new Date(article.scheduled_at).toLocaleString()}</strong> (
          {Intl.DateTimeFormat().resolvedOptions().timeZone}). The DesiHerald publisher runs every 5 minutes and
          releases the story automatically — no one has to be online.
        </p>
      )}

      {/* Missing-requirement guard: surfaced before the backend rejects it. */}
      <Dialog open={!!blockers} onOpenChange={(v) => { if (!v) { setBlockers(null); setPendingAfterBlockers(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>This story is not ready yet</DialogTitle>
            <DialogDescription>
              The newsroom rules require the fields below before you can {pendingAfterBlockers === "publish" ? "publish" : "move this story forward"}.
            </DialogDescription>
          </DialogHeader>
          <ul className="text-sm list-disc pl-5 space-y-1">
            {(blockers || []).map((b) => <li key={b}>{b}</li>)}
          </ul>
          <DialogFooter>
            <Button onClick={() => { setBlockers(null); setPendingAfterBlockers(null); }}>Back to the article</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Feedback / reason dialog */}
      <Dialog open={!!noteDialog} onOpenChange={(v) => { if (!v) setNoteDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{noteDialog?.title}</DialogTitle>
            <DialogDescription>{noteDialog?.description}</DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="workflow-note">{noteDialog?.label}</Label>
            <Textarea id="workflow-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setNoteDialog(null)}>Cancel</Button>
            <Button onClick={submitNote} disabled={busy}>Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule dialog */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{article.scheduled_at ? "Reschedule publication" : "Schedule publication"}</DialogTitle>
            <DialogDescription>
              The story stays private until the chosen time, then the server publisher releases it automatically.
              Times are in {Intl.DateTimeFormat().resolvedOptions().timeZone}.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="schedule-at">Publish at</Label>
            <Input id="schedule-at" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setScheduleOpen(false)}>Cancel</Button>
            <Button onClick={submitSchedule} disabled={busy}>Confirm schedule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
};
