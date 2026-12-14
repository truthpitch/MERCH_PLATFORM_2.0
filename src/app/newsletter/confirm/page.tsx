import type { Metadata } from "next";
import { CONFIRM_DAYS, confirmSubscription } from "@/lib/newsletter/subscribers";
import { NewsletterNotice } from "../NewsletterNotice";

export const metadata: Metadata = { title: "Newsletter", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The link in the sign-up email: confirms the address (double opt-in). */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const result = await confirmSubscription((await searchParams).token);

  if (result === "confirmed" || result === "already") {
    return (
      <NewsletterNotice title={result === "confirmed" ? "You're subscribed!" : "You're already subscribed"}>
        <p>Thanks for confirming. You'll get our newsletter with new designs and news.</p>
        <p className="text-sm">Every newsletter has an unsubscribe link at the bottom, so you can stop any time.</p>
      </NewsletterNotice>
    );
  }
  return (
    <NewsletterNotice title={result === "expired" ? "This link has expired" : "This link doesn't work"}>
      <p>
        {result === "expired"
          ? `Confirm links work for ${CONFIRM_DAYS} days.`
          : "It may have been copied incompletely, or you already used a newer link."}{" "}
        Please sign up again at the bottom of any page in the shop, and we'll send you a new one.
      </p>
    </NewsletterNotice>
  );
}
