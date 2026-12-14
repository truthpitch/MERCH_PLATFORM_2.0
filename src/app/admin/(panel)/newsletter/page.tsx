import Link from "next/link";
import { Card, PageTitle, SavedNotice } from "@/components/admin/Card";
import { smallButtonClass } from "@/components/admin/styles";
import { ConfirmButton } from "@/components/admin/ui";
import { prisma } from "@/lib/db";
import { isMailConfigured } from "@/lib/mail";
import { createNewsletterAction, deleteNewsletterAction } from "../../newsletter-actions";

const dateTime = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" });

export default async function NewsletterAdmin({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const [sp, newsletters, subscribed, deliveries] = await Promise.all([
    searchParams,
    prisma.newsletter.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.newsletterSubscriber.count({ where: { status: "subscribed" } }),
    prisma.newsletterDelivery.groupBy({ by: ["newsletterId", "status"], _count: true }),
  ]);
  const counts = (id: number, status: string) => deliveries.find((d) => d.newsletterId === id && d.status === status)?._count ?? 0;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <PageTitle
          title="Newsletter"
          description="Write a newsletter, send yourself a test, then send it to everyone who signed up. Times are Amsterdam time."
        />
        <form action={createNewsletterAction} className="mb-8">
          <button className="bg-black px-5 py-3 text-sm font-medium text-white hover:bg-neutral-800">+ New newsletter</button>
        </form>
      </div>
      <SavedNotice show={sp.deleted === "1"}>Newsletter deleted.</SavedNotice>
      <SavedNotice show={sp.deleted === "sending"}>A newsletter that&apos;s still being sent can&apos;t be deleted. Open it, click “Stop sending”, then delete it.</SavedNotice>
      {!isMailConfigured() && (
        <p className="mb-6 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Email sending isn&apos;t set up on this server (SMTP settings), so sign-ups and newsletters can&apos;t be sent yet.
        </p>
      )}

      <p className="mb-6 text-sm text-neutral-600">
        <strong className="text-black">{subscribed}</strong> {subscribed === 1 ? "person is" : "people are"} subscribed.{" "}
        <Link href="/admin/newsletter/subscribers" className="underline underline-offset-4 hover:text-black">
          See the list
        </Link>
      </p>

      <Card>
        {newsletters.length === 0 ? (
          <p className="text-sm text-neutral-600">No newsletters yet. Click “New newsletter” to write the first one.</p>
        ) : (
          <ul className="divide-y divide-neutral-200">
            {newsletters.map((n) => {
              const sent = counts(n.id, "sent");
              const failed = counts(n.id, "failed");
              const waiting = counts(n.id, "pending") + counts(n.id, "sending");
              const total = sent + failed + waiting;
              return (
                <li key={n.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link href={`/admin/newsletter/${n.id}`} className="font-medium text-black hover:underline hover:underline-offset-4">
                      {n.subject || "(no subject yet)"}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-neutral-500">
                      {n.status === "draft" && <span className="text-black">Draft</span>}
                      {n.status === "draft" && <span>· edited {dateTime(n.updatedAt)}</span>}
                      {n.status === "sending" && (
                        <span className="text-black">
                          Sending: {sent} of {total} sent
                        </span>
                      )}
                      {n.status === "sent" && (
                        <span className="text-black">
                          Sent to {sent} {sent === 1 ? "person" : "people"}
                        </span>
                      )}
                      {n.status !== "draft" && failed > 0 && <span>· {failed} not delivered</span>}
                      {n.status === "sent" && n.sentAt && <span>· {dateTime(n.sentAt)}</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                    <Link href={`/admin/newsletter/${n.id}`} className={smallButtonClass}>
                      {n.status === "draft" ? "Edit" : "View"}
                    </Link>
                    {n.status !== "sending" && (
                      <form action={deleteNewsletterAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <ConfirmButton
                          className={smallButtonClass}
                          message={
                            n.status === "draft"
                              ? `Delete the draft “${n.subject || "(no subject)"}”? This can't be undone.`
                              : `Delete “${n.subject}” from this list, with its sending report? Emails already sent stay in people's inboxes. This can't be undone.`
                          }
                        >
                          Delete
                        </ConfirmButton>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
