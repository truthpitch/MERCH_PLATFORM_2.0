"use server";

import { isRateLimited } from "@/lib/rate-limit";
import { normalizeEmail, subscribe } from "@/lib/newsletter/subscribers";

export type SignupState = { ok?: boolean; error?: string; email?: string };

/** The sign-up form in the shop footer. Always the same answer, so it never reveals who's subscribed. */
export async function newsletterSignupAction(_prev: SignupState, formData: FormData): Promise<SignupState> {
  // Honeypot: people never see or fill the hidden field. Pretend success for bots.
  if (String(formData.get("company") ?? "").trim()) return { ok: true };
  const raw = String(formData.get("email") ?? "").trim().slice(0, 200);
  const email = normalizeEmail(raw);
  if (!email) return { error: "That email address doesn't look right.", email: raw };
  if (await isRateLimited("newsletter-signup", 5, 10 * 60 * 1000)) {
    return { error: "Too many tries. Please wait a few minutes and try again.", email: raw };
  }
  const result = await subscribe(email);
  if (result === "check-inbox") return { ok: true };
  return { error: "Sorry, signing up isn't working right now. Please try again later.", email: raw };
}
