import type { Metadata } from "next";
import { subscriberByUnsubscribeToken } from "@/lib/newsletter/subscribers";
import { NewsletterNotice } from "../NewsletterNotice";
import { unsubscribeAction } from "./actions";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * The unsubscribe link at the bottom of every newsletter. Opening the link only shows a button:
 * some mail programs open links by themselves to check them, which must not unsubscribe anyone.
 */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const sp = await searchParams;
  const subscriber = await subscriberByUnsubscribeToken(sp.token);

  if (!subscriber) {
    return (
      <NewsletterNotice title="This link doesn't work">
        <p>It may have been copied incompletely. Please use the unsubscribe link at the bottom of one of our newsletters, or contact us and we'll remove you.</p>
      </NewsletterNotice>
    );
  }
  if (sp.done || subscriber.status === "unsubscribed") {
    return (
      <NewsletterNotice title="You're unsubscribed">
        <p>
          <strong className="text-black">{subscriber.email}</strong> won&apos;t get our newsletter anymore.
        </p>
        <p className="text-sm">Changed your mind? You can sign up again at the bottom of any page in the shop.</p>
      </NewsletterNotice>
    );
  }
  return (
    <NewsletterNotice title="Unsubscribe from the newsletter?">
      <p>
        <strong className="text-black">{subscriber.email}</strong> will stop getting the TruthPitch newsletter.
      </p>
      <form action={unsubscribeAction}>
        <input type="hidden" name="token" value={sp.token} />
        <button className="w-full border border-black px-6 py-3 text-sm font-medium text-black hover:bg-black hover:text-white">Yes, unsubscribe me</button>
      </form>
    </NewsletterNotice>
  );
}
