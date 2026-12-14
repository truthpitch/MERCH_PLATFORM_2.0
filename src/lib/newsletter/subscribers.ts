// Newsletter subscribers, with double opt-in (required in practice under EU privacy law):
//   1. someone enters their email in the shop footer → "pending", and we email a confirm link;
//   2. they click it → "subscribed" (only these get newsletters);
//   3. every newsletter has an unsubscribe link → "unsubscribed".
// The sign-up form always gives the same answer, so it never reveals who is subscribed.
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../db";
import { describeMailError, isMailConfigured, sendMail } from "../mail";
import { publicSiteUrl } from "../site";

export const CONFIRM_DAYS = 7;
/** Don't send another confirm email to the same address within this time (stops inbox flooding). */
const RESEND_AFTER_MS = 10 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

export function normalizeEmail(raw: unknown): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  return email.length <= 200 && EMAIL_RE.test(email) ? email : null;
}

export type SubscribeResult = "check-inbox" | "unavailable" | "failed";

/** Starts a sign-up: stores the address as pending and emails the confirm link. */
export async function subscribe(email: string): Promise<SubscribeResult> {
  if (!isMailConfigured()) return "unavailable";
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  // Already subscribed: say "check your inbox" like always, but send nothing.
  if (existing?.status === "subscribed") return "check-inbox";
  if (existing?.confirmSentAt && Date.now() - existing.confirmSentAt.getTime() < RESEND_AFTER_MS) return "check-inbox";

  const token = newToken();
  const data = { status: "pending", confirmTokenHash: hash(token), confirmSentAt: new Date(), unsubscribedAt: null };
  await prisma.newsletterSubscriber.upsert({
    where: { email },
    update: data,
    create: { email, unsubscribeToken: newToken(), ...data },
  });

  const link = `${publicSiteUrl()}/newsletter/confirm?token=${token}`;
  try {
    await sendMail({
      to: email,
      fromName: "TruthPitch",
      subject: "Please confirm your TruthPitch newsletter sign-up",
      text: [
        "Hi,",
        "",
        "Thanks for signing up for the TruthPitch newsletter. Please click this link to confirm your email address:",
        "",
        link,
        "",
        `The link works for ${CONFIRM_DAYS} days. If you didn't sign up, ignore this email and you won't hear from us.`,
        "",
        "TruthPitch",
      ].join("\n"),
    });
    return "check-inbox";
  } catch (err) {
    console.error("Newsletter confirm email failed", describeMailError(err));
    return "failed";
  }
}

export type ConfirmResult = "confirmed" | "already" | "expired" | "invalid";

/** The confirm link from the sign-up email. */
export async function confirmSubscription(token: unknown): Promise<ConfirmResult> {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return "invalid";
  const row = await prisma.newsletterSubscriber.findUnique({ where: { confirmTokenHash: hash(token) } });
  if (!row) return "invalid";
  if (row.status === "subscribed") return "already";
  if (!row.confirmSentAt || Date.now() - row.confirmSentAt.getTime() > CONFIRM_DAYS * 24 * 60 * 60 * 1000) return "expired";
  await prisma.newsletterSubscriber.update({
    where: { id: row.id },
    data: { status: "subscribed", confirmedAt: new Date(), unsubscribedAt: null },
  });
  return "confirmed";
}

/** Finds the subscriber behind an unsubscribe link (null if the link is wrong). */
export async function subscriberByUnsubscribeToken(token: unknown) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  return prisma.newsletterSubscriber.findUnique({ where: { unsubscribeToken: token } });
}

/** Unsubscribes the address behind the link. Returns false when the link is wrong. */
export async function unsubscribe(token: unknown): Promise<boolean> {
  const row = await subscriberByUnsubscribeToken(token);
  if (!row) return false;
  if (row.status !== "unsubscribed") {
    await prisma.newsletterSubscriber.update({
      where: { id: row.id },
      data: { status: "unsubscribed", unsubscribedAt: new Date(), confirmTokenHash: null },
    });
    // Anything still waiting to be sent to them is cancelled.
    await prisma.newsletterDelivery.updateMany({ where: { subscriberId: row.id, status: "pending" }, data: { status: "failed", error: "Unsubscribed" } });
  }
  return true;
}

export function unsubscribeUrl(token: string): string {
  return `${publicSiteUrl()}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
}

/** Is this address subscribed (confirmed)? Used on the My account page. */
export async function isSubscribed(email: string): Promise<boolean> {
  const row = await prisma.newsletterSubscriber.findUnique({ where: { email: email.toLowerCase() }, select: { status: true } });
  return row?.status === "subscribed";
}

/**
 * Newsletter on/off from My account. No confirm email needed: an account can only sign in after
 * its email address was activated with an emailed link, so the address is already confirmed.
 */
export async function setSubscribedFromAccount(rawEmail: string, on: boolean): Promise<void> {
  const email = rawEmail.toLowerCase();
  if (on) {
    const data = { status: "subscribed", confirmedAt: new Date(), unsubscribedAt: null, confirmTokenHash: null };
    await prisma.newsletterSubscriber.upsert({ where: { email }, update: data, create: { email, unsubscribeToken: newToken(), ...data } });
    return;
  }
  const row = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  if (row && row.status !== "unsubscribed") await unsubscribe(row.unsubscribeToken);
}
