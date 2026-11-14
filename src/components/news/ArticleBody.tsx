import { Fragment, type ReactNode } from "react";

/**
 * Safe article body renderer.
 *
 * Editorial bodies are markdown-ish text. We parse them into React elements —
 * there is intentionally NO dangerouslySetInnerHTML anywhere in the public
 * News surface, so raw HTML/script in a body can never execute. Any HTML tags
 * present in the source are rendered as literal text.
 */

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\)|`[^`]+`)/g;

const safeHref = (raw: string) => {
  const href = raw.trim();
  return /^(https?:\/\/|\/|mailto:|#)/i.test(href) ? href : null;
};

function renderInline(text: string, keyBase: string): ReactNode[] {
  return text.split(INLINE).filter(Boolean).map((chunk, i) => {
    const key = `${keyBase}-${i}`;
    if (chunk.startsWith("**") && chunk.endsWith("**")) return <strong key={key}>{chunk.slice(2, -2)}</strong>;
    if (chunk.startsWith("`") && chunk.endsWith("`")) return <code key={key} className="px-1 py-0.5 rounded bg-muted text-[0.9em]">{chunk.slice(1, -1)}</code>;
    if (chunk.startsWith("*") && chunk.endsWith("*")) return <em key={key}>{chunk.slice(1, -1)}</em>;
    const link = chunk.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const href = safeHref(link[2]);
      if (!href) return <Fragment key={key}>{link[1]}</Fragment>;
      const external = /^https?:\/\//i.test(href);
      return (
        <a
          key={key}
          href={href}
          className="text-primary underline underline-offset-2 hover:opacity-80"
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {link[1]}
        </a>
      );
    }
    return <Fragment key={key}>{chunk}</Fragment>;
  });
}

export default function ArticleBody({ body }: { body: string | null | undefined }) {
  if (!body || !body.trim()) {
    return <p className="text-muted-foreground italic">This story has no body text yet.</p>;
  }

  const blocks = body.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const nodes: ReactNode[] = [];

  blocks.forEach((raw, bi) => {
    const block = raw.trim();
    if (!block) return;
    const key = `b${bi}`;

    const image = block.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (image) {
      const src = safeHref(image[2]);
      if (!src) return;
      nodes.push(
        <figure key={key} className="my-8">
          <img src={src} alt={image[1] || ""} loading="lazy" className="w-full rounded-xl" />
          {image[1] && <figcaption className="mt-2 text-xs text-muted-foreground">{image[1]}</figcaption>}
        </figure>,
      );
      return;
    }

    if (/^###\s+/.test(block)) {
      nodes.push(<h3 key={key} className="mt-8 mb-3 text-lg md:text-xl font-bold text-secondary">{renderInline(block.replace(/^###\s+/, ""), key)}</h3>);
      return;
    }
    if (/^##\s+/.test(block)) {
      nodes.push(<h2 key={key} className="mt-10 mb-3 text-xl md:text-2xl font-bold text-secondary">{renderInline(block.replace(/^##\s+/, ""), key)}</h2>);
      return;
    }
    if (/^#\s+/.test(block)) {
      nodes.push(<h2 key={key} className="mt-10 mb-3 text-2xl font-bold text-secondary">{renderInline(block.replace(/^#\s+/, ""), key)}</h2>);
      return;
    }
    if (/^>\s?/.test(block)) {
      nodes.push(
        <blockquote key={key} className="my-8 border-l-4 border-primary pl-5 italic text-lg text-secondary/90">
          {renderInline(block.split("\n").map((l) => l.replace(/^>\s?/, "")).join(" "), key)}
        </blockquote>,
      );
      return;
    }
    if (/^(-|\*)\s+/m.test(block) && block.split("\n").every((l) => /^(-|\*)\s+/.test(l.trim()))) {
      nodes.push(
        <ul key={key} className="my-6 space-y-2 list-disc pl-6 marker:text-primary">
          {block.split("\n").map((l, li) => (
            <li key={li}>{renderInline(l.trim().replace(/^(-|\*)\s+/, ""), `${key}-${li}`)}</li>
          ))}
        </ul>,
      );
      return;
    }
    if (block.split("\n").every((l) => /^\d+\.\s+/.test(l.trim()))) {
      nodes.push(
        <ol key={key} className="my-6 space-y-2 list-decimal pl-6 marker:text-primary marker:font-semibold">
          {block.split("\n").map((l, li) => (
            <li key={li}>{renderInline(l.trim().replace(/^\d+\.\s+/, ""), `${key}-${li}`)}</li>
          ))}
        </ol>,
      );
      return;
    }

    nodes.push(
      <p key={key} className="mb-5 leading-[1.75] text-[1.0625rem] md:text-lg text-foreground/90">
        {renderInline(block.replace(/\n/g, " "), key)}
      </p>,
    );
  });

  return <div className="max-w-none">{nodes}</div>;
}
