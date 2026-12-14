"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  EMAIL_RE,
  MIN_PASSWORD_LENGTH,
  endCustomerSession,
  getCustomerId,
  hashPassword,
  safeNext,
  startCustomerSession,
  verifyPassword,
} from "@/lib/customers";
import { ACTIVATION_SEND_FAILED, ACTIVATION_UNAVAILABLE, isMailConfigured, sendActivationEmail } from "@/lib/activation";
import { prisma } from "@/lib/db";
import { mergeGuestFavorites } from "@/lib/favorites";
import { setSubscribedFromAccount } from "@/lib/newsletter/subscribers";
import { isRateLimited } from "@/lib/rate-limit";

export type AccountField = "name" | "email" | "password";
export type AccountState = {
  error?: string;
  fieldErrors?: Partial<Record<AccountField, string>>;
  values?: { name?: string; email?: string };
  /** Set after registering: the activation email went to this address. */
  activationSentTo?: string;
};

/** Against password guessing: 10 tries per 15 minutes per visitor. */
const tooManyTries = () => isRateLimited("account", 10, 15 * 60 * 1000);

const read = (formData: FormData, key: string, max: number) => String(formData.get(key) ?? "").trim().slice(0, max);

export async function registerAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const name = read(formData, "name", 100);
  const email = read(formData, "email", 200).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { name, email };

  const fieldErrors: AccountState["fieldErrors"] = {};
  if (!name) fieldErrors.name = "Please enter your name.";
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (password.length < MIN_PASSWORD_LENGTH) fieldErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  else if (password.length > 200) fieldErrors.password = "That password is too long.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  if (await tooManyTries()) return { error: "Too many attempts. Please wait a few minutes and try again.", values };

  if (await prisma.customer.findUnique({ where: { email }, select: { id: true } })) {
    return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };
  }
  // The account only works after the emailed link is clicked, so mail must be set up.
  if (!isMailConfigured()) return { error: ACTIVATION_UNAVAILABLE, values };

  const customer = await prisma.customer.create({ data: { name, email, passwordHash: await hashPassword(password) } });
  const result = await sendActivationEmail(customer, safeNext(formData.get("next")), { force: true });
  if (result === "failed") {
    // Nothing usable was created: remove it so the visitor can simply try again.
    await prisma.customer.delete({ where: { id: customer.id } }).catch(() => null);
    return { error: ACTIVATION_SEND_FAILED, values };
  }
  return { activationSentTo: email };
}

export async function loginAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const email = read(formData, "email", 200).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { email };
  if (!EMAIL_RE.test(email) || !password) return { error: "Please enter your email and password.", values };
  if (await tooManyTries()) return { error: "Too many attempts. Please wait a few minutes and try again.", values };

  const customer = await prisma.customer.findUnique({ where: { email } });
  // Same message whether the email or the password is wrong, so emails can't be probed.
  if (!customer || !(await verifyPassword(password, customer.passwordHash))) {
    return { error: "That email and password don't match.", values };
  }

  // Right password, but the activation link hasn't been clicked yet: send a new one.
  if (!customer.activatedAt) {
    if (!isMailConfigured()) return { error: ACTIVATION_UNAVAILABLE, values };
    const limited = await isRateLimited("activate", 5, 15 * 60 * 1000);
    const result = limited ? "recent" : await sendActivationEmail(customer, safeNext(formData.get("next")));
    if (result === "failed") return { error: ACTIVATION_SEND_FAILED, values };
    return {
      error:
        result === "sent"
          ? `Your account isn't activated yet. We've sent a new activation link to ${email}. Click it to activate your account.`
          : `Your account isn't activated yet. Click the activation link we emailed to ${email}. Can't find it? Check your spam folder, or try again in a few minutes for a new link.`,
      values,
    };
  }

  await startCustomerSession(customer.id, customer.sessionVersion);
  await mergeGuestFavorites(customer.id);
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction() {
  await endCustomerSession();
  revalidatePath("/", "layout");
  redirect("/");
}

/** Newsletter on/off from My account (the account's email is already confirmed). */
export async function setNewsletterAction(formData: FormData) {
  const id = await getCustomerId();
  if (!id) redirect("/account/login");
  const customer = await prisma.customer.findUnique({ where: { id }, select: { email: true } });
  if (!customer) redirect("/account/login");
  const on = formData.get("newsletter") === "on";
  await setSubscribedFromAccount(customer.email, on);
  redirect(`/account?newsletter=${on ? "on" : "off"}#newsletter`);
}

/** Permanently deletes the account and its favorites (the visitor must tick a confirmation box). */
export async function deleteAccountAction(formData: FormData) {
  const id = await getCustomerId();
  if (!id) redirect("/account/login");
  if (formData.get("confirm") !== "on") redirect("/account?delete=confirm");
  await prisma.customer.delete({ where: { id } }).catch(() => null);
  await endCustomerSession();
  revalidatePath("/", "layout");
  redirect("/?account=deleted");
}
