import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck, Ban, HandCoins, Flag, MessageSquare } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";

/**
 * Marketplace policy surface (M10.2).
 *
 * A pilot cannot open without a published answer to "what may I post?",
 * "what happens if something goes wrong?" and "who is responsible for the
 * money?". This page is the single canonical statement of all three.
 */

const PROHIBITED = [
  "Weapons, ammunition, explosives and related parts",
  "Drugs, controlled substances, vapes, tobacco and alcohol",
  "Prescription medication, medical devices and supplements making health claims",
  "Live animals and animal parts",
  "Counterfeit, replica or stolen goods",
  "Recalled products and unsafe used car seats or cribs",
  "Adult services, escort services and sexual content",
  "Financial services, loans, cryptocurrency and investment offers",
  "Personal data, account credentials, tickets resold above face value where prohibited",
  "Immigration, visa or legal outcome guarantees",
  "Job posts requiring an upfront payment from the applicant",
  "Anything that is illegal where the buyer or seller is located",
];

const SELLER_RULES = [
  "List one real item or service per post, with your own photos.",
  "State the price honestly. Hidden fees added after contact are not allowed.",
  "Describe condition and faults accurately, including for used goods.",
  "Keep contact details in the listing fields — not inside images or the title.",
  "Mark items sold, and remove listings you can no longer honour.",
  "Do not repost the same item repeatedly to gain visibility.",
];

const SAFETY = [
  "Meet in a public place, ideally a police-station safe-exchange zone.",
  "Bring someone with you for high-value items and evening meetings.",
  "Inspect the item before paying, and never pay before you have seen it.",
  "Prefer cash or an instant traceable transfer at the point of handover.",
  "Never share bank logins, one-time codes or copies of ID documents.",
  "Treat pressure to move off Desi Herald, or to pay a deposit first, as a red flag.",
];

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof ShieldCheck;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-card border border-border/60 rounded-2xl p-6 shadow-soft">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-secondary">
        <Icon className="h-5 w-5 text-primary" /> {title}
      </h2>
      <div className="mt-3 text-sm text-foreground/80 space-y-2">{children}</div>
    </section>
  );
}

export default function MarketplaceGuidelines() {
  useDocumentMeta({
    title: "Marketplace Rules & Safety | Desi Herald",
    description:
      "What you may post on the Desi Herald Marketplace, prohibited items, safe-meeting guidance, and how to report a listing or a seller.",
    canonicalPath: "/marketplace/guidelines",
  });

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-6 space-y-5 max-w-3xl">
        <Link to="/marketplace" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to Marketplace
        </Link>

        <header>
          <h1 className="text-3xl font-bold text-secondary">Marketplace rules &amp; safety</h1>
          <p className="mt-2 text-muted-foreground">
            Desi Herald Marketplace is a community noticeboard for the South Asian community. These rules apply to
            every listing and every message.
          </p>
        </header>

        <Section icon={HandCoins} title="Who handles the money">
          <p>
            <strong>Desi Herald does not sell anything, hold funds, process payments, ship goods or verify items.</strong>{" "}
            Every transaction is a private arrangement between the buyer and the seller. We provide the listing and
            the introduction; price, payment, delivery, warranties, refunds and disputes are entirely between the two
            of you.
          </p>
          <p>
            Because we are not part of the transaction, there is no Desi Herald buyer protection, escrow or refund
            programme. Verified badges reflect checks on the seller's account — they are not a guarantee of any
            individual item, price or outcome.
          </p>
        </Section>

        <Section icon={Ban} title="What you may not post">
          <ul className="list-disc pl-5 space-y-1">
            {PROHIBITED.map((p) => <li key={p}>{p}</li>)}
          </ul>
          <p className="text-muted-foreground">
            Listings that break these rules are removed without notice, and repeat breaches end in the account being
            suspended.
          </p>
        </Section>

        <Section icon={ShieldCheck} title="Seller rules">
          <ul className="list-disc pl-5 space-y-1">
            {SELLER_RULES.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </Section>

        <Section icon={MessageSquare} title="Meeting and paying safely">
          <ul className="list-disc pl-5 space-y-1">
            {SAFETY.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </Section>

        <Section icon={Flag} title="Reporting a problem">
          <p>
            Every listing has a <strong>Report</strong> action. Use it for scams, prohibited items, misleading prices
            or abusive messages. Reports reach our moderation queue and are reviewed by a person — we aim to respond
            within two working days during the pilot.
          </p>
          <p>
            If you believe you are in danger or have been the victim of a crime, contact your local police first. We
            cooperate with lawful requests from law enforcement.
          </p>
        </Section>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
