import { MODULES, type DiscoveryItem } from "./types";
export const normalizeText = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function lexicalScore(title: string, summary: string, category: string | null, tags: string[], query: string): number {
  const q = normalizeText(query), t = normalizeText(title);
  if (!q) return 1;
  if (t === q) return 400;
  if (t.startsWith(q)) return 300;
  const tokens = q.split(" ");
  if (tokens.every(x => t.split(" ").includes(x))) return 200;
  const bag = normalizeText([title,summary,category,...tags].join(" ")).split(" ");
  return tokens.every(x => bag.includes(x)) ? 100 : 0;
}
export function rankItems(items: DiscoveryItem[], query: string, now = Date.now()): DiscoveryItem[] {
  return items.map(item => {
    const lexical = lexicalScore(item.title,item.summary,item.category,item.tags,query);
    const age = item.date ? (now - Date.parse(item.date)) / 86_400_000 : NaN;
    const fresh = age >= 0 && age < 30 ? 0.5 * (1-age/30) : 0;
    const local = item.evidence.includes("Selected locality") ? 0.5 : 0;
    const score = lexical ? lexical + fresh + local : 0;
    const reason = query.trim() ? lexical === 400 ? "Exact title match" : lexical === 300 ? "Title prefix match" : lexical === 200 ? "All query words in title" : "Query words in public description or category" : "Public community discovery";
    return {...item,score,evidence:[reason,...item.evidence,...(fresh ? ["Published within 30 days"] : [])]};
  }).filter(x => x.score > 0).sort((a,b) => b.score-a.score || a.id.localeCompare(b.id));
}
/** Organic diversity is independent of payment. At most two per module and one disclosed paid slot. */
export function composeHighlights(items: DiscoveryItem[], limit = 10): DiscoveryItem[] {
  const seen = new Set<string>();
  const ranked = [...items].sort((a,b) => b.score-a.score || a.id.localeCompare(b.id));
  const unique = ranked.filter(x => { const key = x.href.split(/[?#]/)[0].replace(/\/$/,""); if(seen.has(key)) return false; seen.add(key); return true; });
  const buckets = MODULES.map(module => unique.filter(x => x.module === module && x.sponsorship === "organic").slice(0,2));
  const result: DiscoveryItem[] = [];
  for (let round=0;round<2;round++) for (const bucket of buckets) { const item=bucket[round]; if(item && result.length<limit) result.push(item); }
  const paid = unique.find(x => x.sponsorship !== "organic" && !result.some(y=>y.id===x.id && y.module===x.module));
  if(paid && limit>0 && result.length===limit) result.pop();
  const finalPaid = limit>0 ? paid : undefined;
  // Payment does not affect scores or organic membership. Treat the disclosed final slot
  // as a boundary while arranging organic modules, preserving each module’s own order.
  const arrange = (remaining: DiscoveryItem[], previous?: DiscoveryItem["module"]): DiscoveryItem[] | null => {
    if (!remaining.length) return finalPaid?.module === previous ? null : [];
    const tried = new Set<DiscoveryItem["module"]>();
    for (let i=0;i<remaining.length;i++) {
      const item=remaining[i];
      if(item.module===previous || tried.has(item.module)) continue;
      tried.add(item.module);
      const rest=arrange(remaining.filter((_,j)=>j!==i),item.module);
      if(rest) return [item,...rest];
    }
    return null;
  };
  const modules = new Set([...result,...(finalPaid ? [finalPaid] : [])].map(x=>x.module));
  if(modules.size<=1) return [...result,...(finalPaid ? [finalPaid] : [])];
  let arranged=arrange(result);
  // If sparse multi-module supply cannot separate every repeated card, shorten the
  // dominant organic bucket rather than forcing a duplicate adjacency or adding supply.
  while(!arranged && result.length) {
    const counts=MODULES.map(module=>({module,count:result.filter(x=>x.module===module).length+(finalPaid?.module===module ? 1 : 0)}));
    counts.sort((a,b)=>b.count-a.count || MODULES.indexOf(a.module)-MODULES.indexOf(b.module));
    const dominant=counts.find(x=>result.some(item=>item.module===x.module));
    const index=result.map(x=>x.module).lastIndexOf(dominant?.module ?? result[0].module);
    result.splice(index,1);
    arranged=arrange(result);
  }
  return [...(arranged ?? []),...(finalPaid ? [finalPaid] : [])];
}
