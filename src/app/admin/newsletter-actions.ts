"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { describeMailError, isMailConfigured } from "@/lib/mail";
import { normalizeEmail } from "@/lib/newsletter/subscribers";
import { sendBatch, sendTest, startSending } from "@/lib/newsletter/send";

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").replace(/\r\n?/g, "\n").slice(0, max).trim();
const editUrl = (id: number, query: string) => `/admin/newsletter/${id}?${query}`;

const SUBJECT_MAX = 150;
const BODY_MAX = 50_000;
/** Emails sent straight away when you click Send; the cron job sends the rest. */
const FIRST_BATCH = 10;

/** "New newsletter": creates an empty draft and opens it. */
export async function createNewsletterAction() {
  await requireAdmin();
  const n = await prisma.newsletter.create({ data: { subject: "" } });
  redirect(`/admin/newsletter/${n.id}`);
}

async function saveDraft(fd: FormData) {
  const id = Number(fd.get("id")) || 0;
  const data = { subject: text(fd, "subject", SUBJECT_MAX), body: text(fd, "body", BODY_MAX) };
  // Only drafts can change: what was sent stays as it was sent.
  await prisma.newsletter.updateMany({ where: { id, status: "draft" }, data });
  return { id, ...data };
}

/**
 * The editor's buttons all submit the same form, so nothing typed is lost:
 * intent = "save" | "test" | "send".
 */
export async function newsletterFormAction(fd: FormData) {
  await requireAdmin();
  const intent = String(fd.get("intent") ?? "save");
  const draft = await saveDraft(fd);
  const { id } = draft;

  if (intent === "save") redirect(editUrl(id, "saved=1"));
  if (!draft.subject) redirect(editUrl(id, "error=subject"));
  if (!draft.body) redirect(editUrl(id, "error=body"));
  if (!isMailConfigured()) redirect(editUrl(id, "error=mail"));

  if (intent === "test") {
    const to = normalizeEmail(fd.get("testTo"));
    if (!to) redirect(editUrl(id, "error=testto"));
    try {
      await sendTest(draft, to);
    } catch (err) {
      const info = describeMailError(err);
      console.error("Newsletter test email failed", info);
      redirect(editUrl(id, `error=testfail&hint=${encodeURIComponent(info.hint)}`));
    }
    redirect(editUrl(id, `tested=${encodeURIComponent(to)}`));
  }

  if (intent === "send") {
    if (fd.get("confirmSend") !== "yes") redirect(editUrl(id, "error=confirm"));
    const count = await startSending(id);
    // Send the first few right away; the cron job (every 5 minutes) sends the rest.
    if (count > 0) await sendBatch(FIRST_BATCH).catch((err) => console.error("Newsletter first batch failed", err instanceof Error ? err.message : err));
    revalidatePath("/admin/newsletter");
    redirect(editUrl(id, `started=${count}`));
  }
  redirect(editUrl(id, "saved=1"));
}

/**
 * Deletes a newsletter (a draft, or a sent one with its sending report).
 * One that's still being sent must be stopped first, so nothing goes out half-deleted.
 */
export async function deleteNewsletterAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id")) || 0;
  const r = await prisma.newsletter.deleteMany({ where: { id, status: { in: ["draft", "sent"] } } });
  if (r.count === 0) redirect(`/admin/newsletter?deleted=sending`);
  revalidatePath("/admin/newsletter");
  redirect("/admin/newsletter?deleted=1");
}

/** Copies any newsletter into a new draft (e.g. to send a similar one later). */
export async function duplicateNewsletterAction(fd: FormData) {
  await requireAdmin();
  const source = await prisma.newsletter.findUnique({ where: { id: Number(fd.get("id")) || 0 } });
  if (!source) redirect("/admin/newsletter");
  const copy = await prisma.newsletter.create({ data: { subject: source.subject, body: source.body } });
  redirect(`/admin/newsletter/${copy.id}?copied=1`);
}

/** "Send next batch now" on a newsletter that's being sent (instead of waiting for the cron job). */
export async function sendNextBatchAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id")) || 0;
  const r = await sendBatch(FIRST_BATCH);
  redirect(editUrl(id, `batch=${r.sent}${r.stoppedBecause ? `&hint=${encodeURIComponent(r.stoppedBecause)}` : ""}`));
}

/** Stops a newsletter that's being sent: whoever hasn't got it yet, won't. */
export async function stopSendingAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id")) || 0;
  await prisma.newsletterDelivery.updateMany({ where: { newsletterId: id, status: "pending" }, data: { status: "failed", error: "Stopped by admin" } });
  await prisma.newsletter.updateMany({ where: { id, status: "sending" }, data: { status: "sent", sentAt: new Date() } });
  redirect(editUrl(id, "stopped=1"));
}

// ── Subscribers ──────────────────────────────────────────────

function subscribersUrl(fd: FormData, done: string) {
  const qs = new URLSearchParams();
  const q = text(fd, "returnQ", 100);
  const status = text(fd, "returnStatus", 20);
  if (q) qs.set("q", q);
  if (status) qs.set("status", status);
  qs.set("done", done);
  return `/admin/newsletter/subscribers?${qs}`;
}

/** Removes an address completely (e.g. when someone asks to have their data deleted). */
export async function deleteSubscriberAction(fd: FormData) {
  await requireAdmin();
  await prisma.newsletterSubscriber.deleteMany({ where: { id: Number(fd.get("id")) || 0 } });
  redirect(subscribersUrl(fd, "deleted"));
}

/** Unsubscribes an address on someone's request (kept in the list as "unsubscribed"). */
export async function unsubscribeSubscriberAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id")) || 0;
  await prisma.newsletterSubscriber.updateMany({ where: { id }, data: { status: "unsubscribed", unsubscribedAt: new Date(), confirmTokenHash: null } });
  await prisma.newsletterDelivery.updateMany({ where: { subscriberId: id, status: "pending" }, data: { status: "failed", error: "Unsubscribed" } });
  redirect(subscribersUrl(fd, "unsubscribed"));
}

/** Deletes sign-ups that were never confirmed and are older than the confirm link (7 days). */
export async function clearExpiredPendingAction(fd: FormData) {
  await requireAdmin();
  const r = await prisma.newsletterSubscriber.deleteMany({
    where: { status: "pending", OR: [{ confirmSentAt: null }, { confirmSentAt: { lt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }] },
  });
  redirect(subscribersUrl(fd, `cleared-${r.count}`));
}

/** Footer sign-up form: on/off, heading and text. */
export async function saveNewsletterSignupAction(fd: FormData) {
  await requireAdmin();
  const data = {
    newsletterSignupOn: fd.get("newsletterSignupOn") === "on",
    newsletterTitle: text(fd, "newsletterTitle", 80) || "Join the newsletter",
    newsletterText: text(fd, "newsletterText", 250),
  };
  await prisma.siteSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  revalidatePath("/", "layout");
  redirect("/admin/newsletter/subscribers?done=form#signup-form");
}
