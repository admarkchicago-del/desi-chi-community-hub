import { supabase } from "@/integrations/supabase/client";

export type EventEmailTemplate =
  | "submission-received"
  | "approved"
  | "rejected"
  | "ticket-confirmation"
  | "reminder-7d"
  | "reminder-24h"
  | "reminder-2h"
  | "update"
  | "cancellation"
  | "post-event-thank-you"
  | "sponsored-promo";

interface EmailRenderInput {
  eventTitle: string;
  eventDateLabel?: string;
  eventLocation?: string;
  recipientName?: string;
  ticketCode?: string;
  qrDataUrl?: string;
  message?: string;
  rejectionReason?: string;
}

const wrap = (title: string, bodyHtml: string) => `
<div style="font-family:Inter,system-ui,sans-serif;max-width:560px;margin:0 auto;background:#fff;color:#0f172a">
  <div style="background:#0f172a;color:#fff;padding:20px 24px;font-weight:700;font-size:18px">DesiHerald</div>
  <div style="padding:24px">
    <h1 style="font-size:20px;margin:0 0 12px">${title}</h1>
    ${bodyHtml}
    <p style="color:#64748b;font-size:12px;margin-top:32px">DesiHerald — Community-first events platform. 0% commission for organizers.</p>
  </div>
</div>`;

export const renderEventEmail = (
  template: EventEmailTemplate,
  d: EmailRenderInput
): { subject: string; html: string } => {
  switch (template) {
    case "submission-received":
      return {
        subject: `We received your event: ${d.eventTitle}`,
        html: wrap(
          "Thanks for submitting your event!",
          `<p>Hi ${d.recipientName ?? "there"},</p><p>We received <strong>${d.eventTitle}</strong> and it's now under review. You'll hear back within 24–48 hours.</p>`
        ),
      };
    case "approved":
      return {
        subject: `Your event is live: ${d.eventTitle}`,
        html: wrap(
          "Your event has been approved 🎉",
          `<p><strong>${d.eventTitle}</strong> is now live on DesiHerald.</p>`
        ),
      };
    case "rejected":
      return {
        subject: `Update on your event submission`,
        html: wrap(
          "Your event needs changes",
          `<p>We were unable to publish <strong>${d.eventTitle}</strong>.</p><p><em>Reason:</em> ${d.rejectionReason ?? "Please contact support."}</p>`
        ),
      };
    case "ticket-confirmation":
      return {
        subject: `Your ticket for ${d.eventTitle}`,
        html: wrap(
          `You're going to ${d.eventTitle}`,
          `<p>Hi ${d.recipientName ?? "there"}, your registration is confirmed.</p>
          <p><strong>When:</strong> ${d.eventDateLabel ?? ""}<br/><strong>Where:</strong> ${d.eventLocation ?? ""}</p>
          <p><strong>Ticket ID:</strong> ${d.ticketCode}</p>
          ${d.qrDataUrl ? `<div style="text-align:center;margin:16px 0"><img src="${d.qrDataUrl}" alt="QR" width="180" height="180"/></div>` : ""}
          <p>Show this email or the QR code at the entrance.</p>`
        ),
      };
    case "reminder-7d":
      return { subject: `${d.eventTitle} is in 1 week`, html: wrap("Save the date", `<p>Just a week to go until <strong>${d.eventTitle}</strong>.</p>`) };
    case "reminder-24h":
      return { subject: `Tomorrow: ${d.eventTitle}`, html: wrap("See you tomorrow", `<p><strong>${d.eventTitle}</strong> is tomorrow!</p>`) };
    case "reminder-2h":
      return { subject: `Starting soon: ${d.eventTitle}`, html: wrap("Starting in 2 hours", `<p>Head out — <strong>${d.eventTitle}</strong> starts in 2 hours.</p>`) };
    case "update":
      return { subject: `Update: ${d.eventTitle}`, html: wrap("Event update", `<p>${d.message ?? "There's an update to your event."}</p>`) };
    case "cancellation":
      return { subject: `Cancelled: ${d.eventTitle}`, html: wrap("Event cancelled", `<p>We're sorry — <strong>${d.eventTitle}</strong> has been cancelled.</p>`) };
    case "post-event-thank-you":
      return { subject: `Thanks for coming!`, html: wrap("Thanks for joining us", `<p>We hope you enjoyed <strong>${d.eventTitle}</strong>!</p>`) };
    case "sponsored-promo":
      return { subject: `Featured: ${d.eventTitle}`, html: wrap("A community pick for you", `<p>Don't miss <strong>${d.eventTitle}</strong>, featured by DesiHerald sponsors.</p>`) };
  }
};

export async function scheduleEventEmail(opts: {
  template: EventEmailTemplate;
  recipient: string;
  eventId?: string;
  ticketId?: string;
  orderId?: string;
  scheduledFor?: Date;
}) {
  try {
    await supabase.from("event_email_log").insert({
      template: opts.template,
      recipient: opts.recipient,
      event_id: opts.eventId ?? null,
      ticket_id: opts.ticketId ?? null,
      order_id: opts.orderId ?? null,
      scheduled_for: (opts.scheduledFor ?? new Date()).toISOString(),
      status: "scheduled",
    });
  } catch (e) {
    console.warn("scheduleEventEmail failed (placeholder mode)", e);
  }
}

// Default reminder schedule helpers (placeholders — no send infra yet)
export const scheduleStandardReminders = async (
  eventId: string,
  recipient: string,
  startsAtIso: string,
  ticketId?: string
) => {
  const starts = new Date(startsAtIso).getTime();
  const at = (msBefore: number) => new Date(starts - msBefore);
  await Promise.all([
    scheduleEventEmail({ template: "reminder-7d", recipient, eventId, ticketId, scheduledFor: at(7 * 24 * 60 * 60 * 1000) }),
    scheduleEventEmail({ template: "reminder-24h", recipient, eventId, ticketId, scheduledFor: at(24 * 60 * 60 * 1000) }),
    scheduleEventEmail({ template: "reminder-2h", recipient, eventId, ticketId, scheduledFor: at(2 * 60 * 60 * 1000) }),
    scheduleEventEmail({ template: "post-event-thank-you", recipient, eventId, ticketId, scheduledFor: new Date(starts + 24 * 60 * 60 * 1000) }),
  ]);
};
