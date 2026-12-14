// Sending newsletters.
// Mail servers (Hostinger/Titan included) refuse or flag a mailbox that sends hundreds of emails at
// once, so a newsletter is sent in small batches:
//   - "Send" in the admin creates one delivery per subscribed address and sends the first few;
//   - the cron job (every 5 minutes, /api/cron/publish-social) sends the next batch each run.
// A delivery is claimed ("sending") before it's sent, so overlapping runs never send twice.
// Temporary problems (server busy, too many emails, can't connect) leave the rest waiting for the
// next run; an address the server rejects for good is marked failed.
import { prisma } from "../db";
import { createTransport, describeMailError, isMailConfigured, sendMail } from "../mail";
import { renderNewsletter } from "./email";
import { unsubscribeUrl } from "./subscribers";

/** Emails per cron run. Override with NEWSLETTER_BATCH_SIZE (1–200). */
export function batchSize(): number {
  const n = Math.floor(Number(process.env.NEWSLETTER_BATCH_SIZE));
  return n >= 1 && n <= 200 ? n : 30;
}
const PAUSE_MS = 1000; // between two emails, to stay friendly with the mail server
const MAX_ATTEMPTS = 5;
const STALE_MS = 15 * 60 * 1000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Temporary problem (try again later) vs. this one address being refused for good. */
function isTemporary(err: unknown): boolean {
  const e = err as { code?: string; responseCode?: number };
  if (e.responseCode && e.responseCode >= 400 && e.responseCode < 500) return true;
  if (e.responseCode === 535 || e.code === "EAUTH") return true; // login problem: fix settings, then it continues
  return ["ETIMEDOUT", "ECONNECTION", "ECONNREFUSED", "ESOCKET", "EDNS", "ENOTFOUND", "ECONNRESET"].includes(e.code ?? "");
}

/** Starts sending a draft to everyone subscribed right now. Returns how many will get it. */
export async function startSending(newsletterId: number): Promise<number> {
  const claimed = await prisma.newsletter.updateMany({
    where: { id: newsletterId, status: "draft" },
    data: { status: "sending", sendStartedAt: new Date() },
  });
  if (claimed.count === 0) return 0;
  const subscribers = await prisma.newsletterSubscriber.findMany({ where: { status: "subscribed" }, select: { id: true, email: true } });
  if (subscribers.length === 0) {
    await prisma.newsletter.update({ where: { id: newsletterId }, data: { status: "sent", sentAt: new Date() } });
    return 0;
  }
  await prisma.newsletterDelivery.createMany({
    data: subscribers.map((s) => ({ newsletterId, subscriberId: s.id, email: s.email })),
  });
  return subscribers.length;
}

export type BatchResult = { sent: number; failed: number; waiting: number; stoppedBecause?: string };

/** Sends up to `limit` waiting emails (oldest newsletter first). */
export async function sendBatch(limit = batchSize()): Promise<BatchResult> {
  const result: BatchResult = { sent: 0, failed: 0, waiting: 0 };
  // Sign-ups never confirmed within 30 days are deleted (as the privacy policy says).
  await prisma.newsletterSubscriber.deleteMany({ where: { status: "pending", createdAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } });
  // Claims left behind by a run that crashed go back in the queue.
  await prisma.newsletterDelivery.updateMany({
    where: { status: "sending", lockedAt: { lt: new Date(Date.now() - STALE_MS) } },
    data: { status: "pending", lockedAt: null },
  });

  if (isMailConfigured()) {
    const due = await prisma.newsletterDelivery.findMany({
      where: { status: "pending", newsletter: { status: "sending" } },
      orderBy: [{ newsletterId: "asc" }, { id: "asc" }],
      take: limit,
      include: { newsletter: true, subscriber: true },
    });
    const transport = due.length > 0 ? createTransport() : null;
    try {
      for (const [i, d] of due.entries()) {
        const claim = await prisma.newsletterDelivery.updateMany({
          where: { id: d.id, status: "pending" },
          data: { status: "sending", lockedAt: new Date(), attempts: { increment: 1 } },
        });
        if (claim.count === 0) continue;
        // Unsubscribed (or removed) since sending started: skip them.
        if (!d.subscriber || d.subscriber.status !== "subscribed") {
          await prisma.newsletterDelivery.update({ where: { id: d.id }, data: { status: "failed", error: "No longer subscribed", lockedAt: null } });
          result.failed++;
          continue;
        }
        const unsubscribeLink = unsubscribeUrl(d.subscriber.unsubscribeToken);
        const { html, text } = renderNewsletter({ subject: d.newsletter.subject, body: d.newsletter.body, unsubscribeLink });
        try {
          if (i > 0) await sleep(PAUSE_MS);
          await sendMail({
            transport: transport!,
            to: d.email,
            fromName: "TruthPitch",
            subject: d.newsletter.subject,
            text,
            html,
            headers: {
              // Lets Gmail, Apple Mail etc. show their own "Unsubscribe" button (one click, RFC 8058).
              "List-Unsubscribe": `<${unsubscribeLink.replace("/newsletter/unsubscribe", "/api/newsletter/unsubscribe")}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          });
          await prisma.newsletterDelivery.update({ where: { id: d.id }, data: { status: "sent", sentAt: new Date(), error: null, lockedAt: null } });
          result.sent++;
        } catch (err) {
          const info = describeMailError(err);
          const error = `${info.code}: ${info.hint}`.slice(0, 300);
          if (isTemporary(err)) {
            const giveUp = d.attempts + 1 >= MAX_ATTEMPTS;
            await prisma.newsletterDelivery.update({
              where: { id: d.id },
              data: { status: giveUp ? "failed" : "pending", error, lockedAt: null },
            });
            if (giveUp) result.failed++;
            result.stoppedBecause = error;
            console.error("Newsletter: mail server problem, stopping this batch", info);
            break; // the rest waits for the next run
          }
          await prisma.newsletterDelivery.update({ where: { id: d.id }, data: { status: "failed", error, lockedAt: null } });
          result.failed++;
        }
      }
    } finally {
      transport?.close();
    }
  } else {
    result.stoppedBecause = "Email sending isn't set up (SMTP settings).";
  }

  // Newsletters with nothing left to send are done.
  const sending = await prisma.newsletter.findMany({ where: { status: "sending" }, select: { id: true } });
  for (const n of sending) {
    const left = await prisma.newsletterDelivery.count({ where: { newsletterId: n.id, status: { in: ["pending", "sending"] } } });
    if (left === 0) await prisma.newsletter.update({ where: { id: n.id }, data: { status: "sent", sentAt: new Date() } });
    result.waiting += left;
  }
  return result;
}

/** A test email of a newsletter (subject gets "[Test]"). Throws when sending fails. */
export async function sendTest(newsletter: { subject: string; body: string }, to: string): Promise<void> {
  const { html, text } = renderNewsletter({ subject: newsletter.subject, body: newsletter.body, unsubscribeLink: unsubscribeUrl("test-email-link-does-nothing") });
  await sendMail({ to, fromName: "TruthPitch", subject: `[Test] ${newsletter.subject}`, text, html });
}
