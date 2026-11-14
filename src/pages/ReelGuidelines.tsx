/**
 * Reels publishing guidelines (R9 creator onboarding).
 *
 * Short by design: what a Reel is, what works, how review happens, and what a
 * creator is responsible for. No legal guarantees are offered here.
 */
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";

const SECTIONS: Array<{ title: string; points: string[] }> = [
  {
    title: "What a DesiHerald Reel is",
    points: [
      "A short vertical video about something real and local: a dish, a shop, an event, a community moment, a story we covered.",
      "Filmed for phones. 9:16 vertical is strongly preferred; square or landscape video is cropped awkwardly.",
      "Roughly 10 to 90 seconds. Long enough to say something, short enough to finish.",
    ],
  },
  {
    title: "What works",
    points: [
      "Clear picture and audible sound. Ambient noise is fine; inaudible speech is not.",
      "A specific title and a caption that says where this is and why it matters.",
      "The right category and the correct city and state, so the Reel reaches the right readers.",
      "Link the Reel to the business, deal, event or story it is about when one exists.",
    ],
  },
  {
    title: "How review works",
    points: [
      "Every Reel is reviewed by the DesiHerald editorial team before it becomes public.",
      "If something needs fixing, the Reel comes back with a reason and you can revise and resubmit it.",
      "Approved Reels appear in the public feed and on the pages they are linked to.",
      "You can archive your own Reel at any time.",
    ],
  },
  {
    title: "Your responsibilities",
    points: [
      "You must have the rights or authorization to publish the video and the music in it. You confirm this when you submit.",
      "No hate speech, harassment, explicit content, misinformation, or content that puts people at risk.",
      "No reposting the same video repeatedly or filling the feed with near-identical promotional clips.",
      "Do not present a Reel as sponsored or endorsed unless DesiHerald has arranged it.",
    ],
  },
  {
    title: "Paid placements",
    points: [
      "Featured and sponsored placements are arranged through DesiHerald's commercial workflow only.",
      "Paid placements are always labelled in the player, and they never change how a Reel is reviewed.",
    ],
  },
];

export default function ReelGuidelines() {
  useDocumentMeta({
    title: "Reels publishing guidelines | DesiHerald",
    description: "How to film, submit and get a DesiHerald Reel published: format, quality, review, and creator responsibilities.",
  });

  return (
    <div className="container max-w-3xl py-10 space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Reels publishing guidelines</h1>
        <p className="text-muted-foreground">
          Everything a DesiHerald creator needs before uploading. It takes two minutes to read.
        </p>
      </header>

      {SECTIONS.map((s) => (
        <Card key={s.title}>
          <CardHeader className="pb-2"><CardTitle className="text-base">{s.title}</CardTitle></CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              {s.points.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </CardContent>
        </Card>
      ))}

      <div className="flex gap-2">
        <Button asChild><Link to="/dashboard/reels/new">Upload a Reel</Link></Button>
        <Button asChild variant="outline"><Link to="/reels">Watch the feed</Link></Button>
      </div>
    </div>
  );
}
