import { Link } from "react-router-dom";
import { Ticket } from "lucide-react";

/**
 * M0: native admissions/payments are dormant. Legacy attendee, check-in,
 * confirmation and financial report pages are replaced by this static gate,
 * which performs no data requests (the original pages are not even loaded).
 */
const DormantTicketingGate = () => (
  <main className="container mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-4 py-16 text-center">
    <Ticket className="h-10 w-10 text-muted-foreground" aria-hidden />
    <h1 className="text-2xl font-semibold text-foreground">Ticketing isn't available yet</h1>
    <p className="text-muted-foreground">
      DesiHerald Events doesn't sell or check in tickets right now. Please use the event's own registration link.
    </p>
    <Link to="/events" className="text-primary underline underline-offset-4">Browse events</Link>
  </main>
);

export default DormantTicketingGate;
