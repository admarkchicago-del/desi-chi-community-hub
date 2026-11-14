import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccountSave } from "@/hooks/useAccountSaves";
import type { SaveTarget } from "@/lib/saves/service";
import { toast } from "sonner";
export default function AccountSaveButton({target, title}: {target: SaveTarget; title: string}) {
  const state = useAccountSave(target);
  if (!state.signedIn && !state.authLoading) return <Button asChild size="sm" variant="ghost" aria-label={`Sign in to save ${title}`}><Link to="/auth?redirect=%2Fdashboard%2Fsaved"><Bookmark className="h-4 w-4 mr-2"/>Sign in to save</Link></Button>;
  if (state.saved === undefined && state.error) return <Button size="sm" variant="ghost" onClick={state.retry}>Retry save status</Button>;
  return <Button size="sm" variant="ghost" disabled={state.authLoading || state.pending || state.saved === undefined} aria-label={`${state.saved ? "Remove" : "Save"} ${title}`} aria-pressed={state.saved ?? false} onClick={() => void state.set(!state.saved).catch(() => toast.error("Couldn’t update your bookmark. Try again."))}>
    {state.saved ? <BookmarkCheck className="h-4 w-4 mr-2"/> : <Bookmark className="h-4 w-4 mr-2"/>}{state.pending ? "Saving…" : state.saved === undefined ? "Checking…" : state.saved ? "Saved" : "Save"}
  </Button>;
}
