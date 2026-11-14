// Fallback tiers used for mock events that have no DB-backed tiers
export interface TicketTier {
  id: string;
  event_id: string;
  name: string;
  description?: string;
  kind: "free_rsvp" | "paid" | "early_bird" | "vip" | "family_group";
  price_cents: number;
  currency: string;
  quantity_total: number | null;
  quantity_sold: number;
  per_order_min: number;
  per_order_max: number;
  sales_start_at?: string | null;
  sales_end_at?: string | null;
  is_active: boolean;
}

export const buildMockTiersForEvent = (eventId: string, isFree: boolean): TicketTier[] => {
  if (isFree) {
    return [
      {
        id: `${eventId}-rsvp`,
        event_id: eventId,
        name: "Free RSVP",
        description: "Reserve your spot at no cost.",
        kind: "free_rsvp",
        price_cents: 0,
        currency: "USD",
        quantity_total: 200,
        quantity_sold: 42,
        per_order_min: 1,
        per_order_max: 6,
        is_active: true,
      },
    ];
  }
  return [
    {
      id: `${eventId}-early`,
      event_id: eventId,
      name: "Early Bird",
      description: "Limited time pricing — until 7 days before event.",
      kind: "early_bird",
      price_cents: 1500,
      currency: "USD",
      quantity_total: 100,
      quantity_sold: 67,
      per_order_min: 1,
      per_order_max: 6,
      is_active: true,
    },
    {
      id: `${eventId}-ga`,
      event_id: eventId,
      name: "General Admission",
      description: "Standard entry to the event.",
      kind: "paid",
      price_cents: 2500,
      currency: "USD",
      quantity_total: 400,
      quantity_sold: 121,
      per_order_min: 1,
      per_order_max: 10,
      is_active: true,
    },
    {
      id: `${eventId}-vip`,
      event_id: eventId,
      name: "VIP",
      description: "Priority seating, complimentary drinks, meet & greet.",
      kind: "vip",
      price_cents: 7500,
      currency: "USD",
      quantity_total: 40,
      quantity_sold: 14,
      per_order_min: 1,
      per_order_max: 4,
      is_active: true,
    },
    {
      id: `${eventId}-family`,
      event_id: eventId,
      name: "Family Pack (4)",
      description: "Admission for 4 — best value for families.",
      kind: "family_group",
      price_cents: 8000,
      currency: "USD",
      quantity_total: 50,
      quantity_sold: 9,
      per_order_min: 1,
      per_order_max: 3,
      is_active: true,
    },
  ];
};
