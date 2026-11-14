import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Bold, Italic, Heading2, Heading3, List, ListOrdered, Quote, Link as LinkIcon,
  Image as ImageIcon, Minus, Undo2, Redo2, Eye, Maximize2, Minimize2, Pilcrow,
} from "lucide-react";
import MediaPicker, { type PickedMedia } from "@/components/news/MediaPicker";
import { wordCount } from "@/lib/news/console";
import { readingMinutes } from "@/lib/news/public";

/**
 * Newsroom body editor.
 *
 * Markdown under the hood (unchanged storage format) with an editorial toolbar.
 * The headline is the page H1, so the toolbar promotes Paragraph / H2 / H3 and
 * deliberately does not offer an H1, fonts, colours or sizes — public
 * typography stays owned by the News design system.
 */
export default function ArticleBodyEditor({
  value,
  onChange,
  renderPreview,
}: {
  value: string;
  onChange: (v: string) => void;
  renderPreview: (md: string) => string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const [full, setFull] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const undoStack = useRef<string[]>([]);
  const redoStack = useRef<string[]>([]);

  const push = (next: string) => {
    undoStack.current.push(value);
    redoStack.current = [];
    onChange(next);
  };

  const undo = () => {
    const prev = undoStack.current.pop();
    if (prev === undefined) return;
    redoStack.current.push(value);
    onChange(prev);
  };
  const redo = () => {
    const next = redoStack.current.pop();
    if (next === undefined) return;
    undoStack.current.push(value);
    onChange(next);
  };

  const wrap = (before: string, after = before, placeholder = "text") => {
    const ta = ref.current;
    if (!ta) return;
    const start = ta.selectionStart, end = ta.selectionEnd;
    const sel = value.slice(start, end) || placeholder;
    push(value.slice(0, start) + before + sel + after + value.slice(end));
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + before.length, start + before.length + sel.length);
    });
  };

  /** Replaces any existing block marker on the current line. */
  const setBlock = (prefix: string) => {
    const ta = ref.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const lineEnd = value.indexOf("\n", start) === -1 ? value.length : value.indexOf("\n", start);
    const line = value.slice(lineStart, lineEnd).replace(/^(#{1,6}\s+|>\s+|-\s+|\d+\.\s+)/, "");
    push(value.slice(0, lineStart) + prefix + line + value.slice(lineEnd));
    requestAnimationFrame(() => ta.focus());
  };

  const insert = (text: string) => {
    const ta = ref.current;
    const at = ta ? ta.selectionStart : value.length;
    push(value.slice(0, at) + text + value.slice(at));
  };

  const onPickMedia = (m: PickedMedia) => {
    const alt = (m.alt || "").replace(/[[\]]/g, "");
    const caption = [m.caption, m.credit].filter(Boolean).join(" — ");
    insert(`\n\n![${alt}](${m.url})${caption ? `\n*${caption}*` : ""}\n\n`);
  };

  const words = wordCount(value);

  const toolbar = (
    <div className="flex flex-wrap items-center gap-0.5 border rounded-t-md p-1 bg-muted/30" role="toolbar" aria-label="Article formatting">
      <TBtn label="Undo" onClick={undo}><Undo2 className="w-4 h-4" /></TBtn>
      <TBtn label="Redo" onClick={redo}><Redo2 className="w-4 h-4" /></TBtn>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <TBtn label="Paragraph" onClick={() => setBlock("")}><Pilcrow className="w-4 h-4" /></TBtn>
      <TBtn label="Heading 2" onClick={() => setBlock("## ")}><Heading2 className="w-4 h-4" /></TBtn>
      <TBtn label="Heading 3" onClick={() => setBlock("### ")}><Heading3 className="w-4 h-4" /></TBtn>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <TBtn label="Bold" onClick={() => wrap("**")}><Bold className="w-4 h-4" /></TBtn>
      <TBtn label="Italic" onClick={() => wrap("*")}><Italic className="w-4 h-4" /></TBtn>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <TBtn label="Bulleted list" onClick={() => setBlock("- ")}><List className="w-4 h-4" /></TBtn>
      <TBtn label="Numbered list" onClick={() => setBlock("1. ")}><ListOrdered className="w-4 h-4" /></TBtn>
      <TBtn label="Blockquote" onClick={() => setBlock("> ")}><Quote className="w-4 h-4" /></TBtn>
      <Separator orientation="vertical" className="h-6 mx-1" />
      <TBtn label="Link" onClick={() => {
        const url = window.prompt("Link URL (a DesiHerald path like /news/business/story also works)");
        if (url) wrap("[", `](${url})`, "link text");
      }}><LinkIcon className="w-4 h-4" /></TBtn>
      <TBtn label="Insert image from the Media Library" onClick={() => setMediaOpen(true)}><ImageIcon className="w-4 h-4" /></TBtn>
      <TBtn label="Horizontal divider" onClick={() => insert("\n\n---\n\n")}><Minus className="w-4 h-4" /></TBtn>
      <div className="ml-auto flex items-center gap-0.5">
        <TBtn label={preview ? "Back to editing" : "Preview formatting"} onClick={() => setPreview((p) => !p)}><Eye className="w-4 h-4" /></TBtn>
        <TBtn label={full ? "Exit full-screen writing" : "Full-screen writing"} onClick={() => setFull((f) => !f)}>
          {full ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </TBtn>
      </div>
    </div>
  );

  const body = (
    <>
      {toolbar}
      {preview ? (
        <div
          className="border border-t-0 rounded-b-md p-4 prose prose-sm dark:prose-invert max-w-none min-h-[16rem]"
          dangerouslySetInnerHTML={{ __html: renderPreview(value) }}
        />
      ) : (
        <Textarea
          ref={ref}
          id="article-body"
          aria-label="Article body"
          rows={full ? 28 : 16}
          className="rounded-t-none text-sm leading-relaxed"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <p className="text-xs text-muted-foreground mt-1">
        {words.toLocaleString()} words · about {readingMinutes(value) || 1} min read (estimated from the text — not
        measured reading time).
      </p>
    </>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <Label htmlFor="article-body">Body</Label>
      </div>

      {full ? (
        <div className="fixed inset-0 z-50 bg-background p-4 overflow-y-auto">
          <div className="max-w-3xl mx-auto">{body}</div>
        </div>
      ) : body}

      <MediaPicker
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        onSelect={onPickMedia}
        title="Insert an image"
        description="Pick from the Media Library or upload. Alt text, caption and credit are stored with the asset."
      />
    </div>
  );
}

function TBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" size="sm" variant="ghost" aria-label={label} title={label} onClick={onClick} className="h-8 w-8 p-0">
      {children}
    </Button>
  );
}
