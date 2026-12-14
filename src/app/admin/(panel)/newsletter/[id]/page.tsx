import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageTitle, SavedNotice } from "@/components/admin/Card";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { inputClass, labelClass, smallButtonClass } from "@/components/admin/styles";
import { ConfirmButton } from "@/components/admin/ui";
import { prisma } from "@/lib/db";
import { contactRecipient, isMailConfigured } from "@/lib/mail";
import { pickerData } from "@/lib/media";
import { renderNewsletter } from "@/lib/newsletter/email";
import { batchSize } from "@/lib/newsletter/send";
import {
  deleteNewsletterAction,
  duplicateNewsletterAction,
  newsletterFormAction,
  sendNextBatchAction,
  stopSendingAction,
} from "../../../newsletter-actions";

type SP = {
  saved?: string;
  error?: string;
  hint?: string;
  tested?: string;
  started?: string;
  batch?: string;
  stopped?: string;
  copied?: string;
};

const ERRORS: Record<string, string> = {
  subject: "Give the newsletter a subject first.",
  body: "Write the newsletter text first.",
  mail: "Email sending isn't set up on this server (SMTP settings), so nothing can be sent.",
  testto: "Enter a valid email address for the test.",
  testfail: "The test email couldn't be sent.",
  confirm: "Tick the box next to the Send button to confirm, then click Send again.",
};

const dateTime = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" });

export default async function EditNewsletter({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const n = await prisma.newsletter.findUnique({ where: { id: Number(id) || 0 } });
  if (!n) notFound();
  const draft = n.status === "draft";
  const preview = renderNewsletter({ subject: n.subject, body: n.body, unsubscribeLink: "#unsubscribe" }).html;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/newsletter" className="text-neutral-600 underline underline-offset-4 hover:text-black">
          ← Newsletter
        </Link>
      </p>
      <PageTitle title={draft ? (n.subject ? "Edit newsletter" : "New newsletter") : n.subject} />

      <SavedNotice show={sp.saved === "1"}>Draft saved.</SavedNotice>
      <SavedNotice show={sp.copied === "1"}>Copied into a new draft. Change what you like, then send it.</SavedNotice>
      <SavedNotice show={Boolean(sp.tested)}>
        Test email sent to {sp.tested}. It can take a minute to arrive; check your spam folder too.
      </SavedNotice>
      <SavedNotice show={sp.started !== undefined}>
        {sp.started === "0"
          ? "Nobody is subscribed yet, so nothing was sent."
          : `Sending started to ${sp.started} ${sp.started === "1" ? "person" : "people"}. The first emails went out right away; the rest follow automatically in small batches every 5 minutes.`}
      </SavedNotice>
      <SavedNotice show={sp.batch !== undefined}>Sent {sp.batch} more.</SavedNotice>
      <SavedNotice show={sp.stopped === "1"}>Sending stopped. People who hadn&apos;t received it yet won&apos;t get it.</SavedNotice>
      {sp.error && ERRORS[sp.error] && (
        <p role="alert" className="mb-6 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {ERRORS[sp.error]}
          {sp.hint && <span className="mt-1 block text-xs">{sp.hint}</span>}
        </p>
      )}
      {!sp.error && sp.hint && (
        <p className="mb-6 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The mail server stopped this batch: {sp.hint} The rest is tried again on the next run.
        </p>
      )}

      {draft ? <DraftEditor n={n} /> : <SendingStatus n={n} />}

      <div className="mt-6">
        <Card title="Preview">
          <p className="mb-3 text-xs text-neutral-500">
            {draft ? "How the email looks (last saved version). " : ""}Mail programs differ a little; send yourself a test to see it for real.
          </p>
          <iframe title="Newsletter preview" srcDoc={preview} sandbox="" className="h-[640px] w-full border border-neutral-200 bg-neutral-100" />
        </Card>
      </div>
    </>
  );
}

async function DraftEditor({ n }: { n: { id: number; subject: string; body: string; updatedAt: Date } }) {
  const [{ media, folders }, subscribed] = await Promise.all([pickerData(), prisma.newsletterSubscriber.count({ where: { status: "subscribed" } })]);
  const mailOk = isMailConfigured();

  return (
    <>
      {/* key: start fresh from the saved values after each save */}
      <form key={n.updatedAt.toISOString()} action={newsletterFormAction} className="space-y-6">
        <input type="hidden" name="id" value={n.id} />
        <Card title="Message">
          <div className="space-y-5">
            <div>
              <label htmlFor="subject" className={labelClass}>
                Subject
              </label>
              <input id="subject" name="subject" defaultValue={n.subject} maxLength={150} placeholder="e.g. New drop: the Truth Exists collection" className={inputClass} />
              <p className="mt-1 text-xs text-neutral-500">The line people see in their inbox. Short and clear works best.</p>
            </div>
            <RichTextEditor
              name="body"
              label="Newsletter text"
              defaultValue={n.body}
              minHeight={320}
              media={media}
              folders={folders}
              placeholder="Write your newsletter… Use the toolbar for headings, bold text, lists, links and images."
            />
            <p className="text-xs text-neutral-500">
              Links to your own pages (like a product) work in the email too. Every email automatically gets an unsubscribe link at the bottom.
            </p>
            <button name="intent" value="save" className="bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800">
              Save draft
            </button>
          </div>
        </Card>

        <Card title="1. Send yourself a test">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="testTo" className={labelClass}>
                Send a test to
              </label>
              <input id="testTo" name="testTo" type="email" defaultValue={contactRecipient()} className={inputClass} />
            </div>
            <button name="intent" value="test" disabled={!mailOk} className="border border-black bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-100 disabled:opacity-40">
              Save &amp; send test
            </button>
          </div>
          <p className="mt-2 text-xs text-neutral-500">Only to this address, with “[Test]” in front of the subject. Its unsubscribe link does nothing.</p>
        </Card>

        <Card title="2. Send to all subscribers">
          {subscribed === 0 ? (
            <p className="text-sm text-neutral-600">
              Nobody is subscribed yet. People sign up with the form at the bottom of every shop page and confirm by email.
            </p>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-neutral-700">
                This sends the newsletter to <strong className="text-black">{subscribed}</strong> {subscribed === 1 ? "person" : "people"}. The first emails go
                out right away, the rest automatically in batches of {batchSize()} every 5 minutes (so your mailbox isn&apos;t blocked for sending too
                much at once). You can&apos;t change it after sending.
              </p>
              <label className="flex items-start gap-2 text-sm text-black">
                <input type="checkbox" name="confirmSend" value="yes" className="mt-0.5 h-4 w-4 accent-black" />
                Yes, send it to all {subscribed} {subscribed === 1 ? "subscriber" : "subscribers"} now.
              </label>
              <button name="intent" value="send" disabled={!mailOk} className="bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-40">
                Save &amp; send to {subscribed} {subscribed === 1 ? "subscriber" : "subscribers"}
              </button>
            </div>
          )}
        </Card>
      </form>

      <form action={deleteNewsletterAction} className="mt-6">
        <input type="hidden" name="id" value={n.id} />
        <ConfirmButton className={smallButtonClass} message="Delete this draft? This can't be undone.">
          Delete draft
        </ConfirmButton>
      </form>
    </>
  );
}

async function SendingStatus({ n }: { n: { id: number; status: string; sendStartedAt: Date | null; sentAt: Date | null } }) {
  const [groups, problems] = await Promise.all([
    prisma.newsletterDelivery.groupBy({ by: ["status"], where: { newsletterId: n.id }, _count: true }),
    prisma.newsletterDelivery.findMany({ where: { newsletterId: n.id, status: "failed" }, orderBy: { id: "asc" }, take: 200 }),
  ]);
  const count = (s: string) => groups.find((g) => g.status === s)?._count ?? 0;
  const sent = count("sent");
  const failed = count("failed");
  const waiting = count("pending") + count("sending");
  const total = sent + failed + waiting;
  const pct = total ? Math.round(((sent + failed) / total) * 100) : 100;

  return (
    <Card title={n.status === "sending" ? "Sending…" : "Sent"}>
      <div className="space-y-4">
        <div className="h-2 w-full bg-neutral-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sending progress">
          <div className="h-2 bg-black" style={{ width: `${pct}%` }} />
        </div>
        <dl className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-neutral-500">Sent</dt>
            <dd className="text-xl font-semibold text-black">{sent}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Waiting</dt>
            <dd className="text-xl font-semibold text-black">{waiting}</dd>
          </div>
          <div>
            <dt className="text-neutral-500">Not delivered</dt>
            <dd className="text-xl font-semibold text-black">{failed}</dd>
          </div>
        </dl>
        <p className="text-xs text-neutral-500">
          {n.sendStartedAt && `Started ${dateTime(n.sendStartedAt)}. `}
          {n.status === "sent" && n.sentAt ? `Finished ${dateTime(n.sentAt)}.` : "The rest goes out automatically every 5 minutes (via the cron job)."}
        </p>

        <div className="flex flex-wrap gap-2">
          {n.status === "sending" && (
            <>
              <form action={sendNextBatchAction}>
                <input type="hidden" name="id" value={n.id} />
                <button className={smallButtonClass}>Send next batch now</button>
              </form>
              <form action={stopSendingAction}>
                <input type="hidden" name="id" value={n.id} />
                <ConfirmButton className={smallButtonClass} message="Stop sending? People who haven't received it yet won't get it.">
                  Stop sending
                </ConfirmButton>
              </form>
            </>
          )}
          <form action={duplicateNewsletterAction}>
            <input type="hidden" name="id" value={n.id} />
            <button className={smallButtonClass}>Copy into a new draft</button>
          </form>
          {n.status === "sent" && (
            <form action={deleteNewsletterAction}>
              <input type="hidden" name="id" value={n.id} />
              <ConfirmButton
                className={smallButtonClass}
                message="Delete this newsletter from the list, with its sending report? Emails already sent stay in people's inboxes. This can't be undone."
              >
                Delete
              </ConfirmButton>
            </form>
          )}
        </div>

        {problems.length > 0 && (
          <details className="border-t border-neutral-200 pt-4">
            <summary className="cursor-pointer text-sm font-medium text-black">Not delivered ({failed})</summary>
            <ul className="mt-3 space-y-1 text-xs text-neutral-600">
              {problems.map((p) => (
                <li key={p.id}>
                  <span className="text-black">{p.email}</span>: {p.error ?? "unknown problem"}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Card>
  );
}
