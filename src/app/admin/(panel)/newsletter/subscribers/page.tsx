import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Card, PageTitle, SavedNotice } from "@/components/admin/Card";
import { inputClass, labelClass, smallButtonClass } from "@/components/admin/styles";
import { ConfirmButton, SubmitButton } from "@/components/admin/ui";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import {
  clearExpiredPendingAction,
  deleteSubscriberAction,
  saveNewsletterSignupAction,
  unsubscribeSubscriberAction,
} from "../../../newsletter-actions";

const PAGE_SIZE = 100;
const STATUSES = [
  { id: "subscribed", label: "Subscribed", help: "Confirmed by email: these get your newsletters." },
  { id: "pending", label: "Waiting for confirmation", help: "Signed up but haven't clicked the link in the confirm email yet. They don't get newsletters." },
  { id: "unsubscribed", label: "Unsubscribed", help: "Used the unsubscribe link (or you unsubscribed them). They don't get newsletters." },
] as const;

const date = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Amsterdam" }) : "–");

type SP = { q?: string; status?: string; page?: string; done?: string };

export default async function SubscribersAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 100) ?? "";
  const status = STATUSES.some((s) => s.id === sp.status) ? sp.status! : "subscribed";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const where: Prisma.NewsletterSubscriberWhereInput = { status, ...(q ? { email: { contains: q.toLowerCase() } } : {}) };

  const [settings, groups, total, rows] = await Promise.all([
    getSettings(),
    prisma.newsletterSubscriber.groupBy({ by: ["status"], _count: true }),
    prisma.newsletterSubscriber.count({ where }),
    prisma.newsletterSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
  ]);
  const count = (s: string) => groups.find((g) => g.status === s)?._count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (params: Partial<SP>) => {
    const qs = new URLSearchParams();
    const merged = { q, status, ...params };
    if (merged.q) qs.set("q", merged.q);
    if (merged.status && merged.status !== "subscribed") qs.set("status", merged.status);
    if (merged.page && merged.page !== "1") qs.set("page", merged.page);
    const s = qs.toString();
    return `/admin/newsletter/subscribers${s ? `?${s}` : ""}`;
  };
  const current = STATUSES.find((s) => s.id === status)!;
  const done = sp.done ?? "";

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/newsletter" className="text-neutral-600 underline underline-offset-4 hover:text-black">
          ← Newsletter
        </Link>
      </p>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <PageTitle
          title="Subscribers"
          description="Everyone who signed up for the newsletter. People are only added after they confirm with the link in our email (double opt-in)."
        />
        <a href="/admin/newsletter/subscribers.csv" className="mb-8 border border-neutral-300 bg-white px-4 py-2 text-sm text-black hover:border-black">
          Download list (CSV)
        </a>
      </div>

      <SavedNotice show={done === "deleted"}>Address removed.</SavedNotice>
      <SavedNotice show={done === "unsubscribed"}>Address unsubscribed.</SavedNotice>
      <SavedNotice show={done.startsWith("cleared-")}>Removed {done.slice(8)} old unconfirmed sign-ups.</SavedNotice>
      <SavedNotice show={done === "form"}>Sign-up form saved.</SavedNotice>

      <div className="mb-6 grid grid-cols-3 gap-3">
        {STATUSES.map((s) => (
          <Link
            key={s.id}
            href={link({ status: s.id, page: "1" })}
            className={`border bg-white p-4 ${s.id === status ? "border-black" : "border-neutral-200 hover:border-neutral-400"}`}
            aria-current={s.id === status ? "page" : undefined}
          >
            <p className="text-2xl font-semibold text-black">{count(s.id)}</p>
            <p className="text-xs text-neutral-600">{s.label}</p>
          </Link>
        ))}
      </div>

      <Card title={current.label}>
        <p className="-mt-2 mb-4 text-sm text-neutral-600">{current.help}</p>
        <form className="mb-4 flex gap-2" role="search">
          {status !== "subscribed" && <input type="hidden" name="status" value={status} />}
          <label htmlFor="sub-q" className="sr-only">
            Search email
          </label>
          <input id="sub-q" name="q" type="search" defaultValue={q} placeholder="Search email address" className={inputClass} />
          <button className="border border-neutral-300 bg-white px-4 text-sm text-black hover:border-black">Search</button>
        </form>

        {rows.length === 0 ? (
          <p className="text-sm text-neutral-600">{q ? "No addresses match your search." : "No addresses here yet."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-neutral-200 text-xs uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 pr-4 font-medium">Signed up</th>
                  <th className="py-2 pr-4 font-medium">{status === "unsubscribed" ? "Unsubscribed" : "Confirmed"}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="break-all py-3 pr-4 text-black">{r.email}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-neutral-600">{date(r.createdAt)}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-neutral-600">{date(status === "unsubscribed" ? r.unsubscribedAt : r.confirmedAt)}</td>
                    <td className="py-3">
                      <div className="flex justify-end gap-2">
                        {r.status === "subscribed" && (
                          <form action={unsubscribeSubscriberAction}>
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="returnQ" value={q} />
                            <input type="hidden" name="returnStatus" value={status} />
                            <ConfirmButton className={smallButtonClass} message={`Unsubscribe ${r.email}? They won't get newsletters anymore.`}>
                              Unsubscribe
                            </ConfirmButton>
                          </form>
                        )}
                        <form action={deleteSubscriberAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="returnQ" value={q} />
                          <input type="hidden" name="returnStatus" value={status} />
                          <ConfirmButton
                            className={smallButtonClass}
                            message={`Remove ${r.email} completely? Use this when someone asks to delete their data. They can sign up again later.`}
                          >
                            Remove
                          </ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
            {page > 1 ? (
              <Link href={link({ page: String(page - 1) })} className="underline underline-offset-4">
                ← Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-neutral-500">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={link({ page: String(page + 1) })} className="underline underline-offset-4">
                Next →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}

        {status === "pending" && count("pending") > 0 && (
          <form action={clearExpiredPendingAction} className="mt-6 border-t border-neutral-200 pt-4">
            <input type="hidden" name="returnStatus" value="pending" />
            <p className="mb-2 text-xs text-neutral-500">Sign-ups that weren&apos;t confirmed within 7 days will never be: you can remove them.</p>
            <button className={smallButtonClass}>Remove unconfirmed sign-ups older than 7 days</button>
          </form>
        )}
      </Card>

      <div id="signup-form" className="mt-6 scroll-mt-20">
        <Card title="Sign-up form in the shop">
          <form action={saveNewsletterSignupAction} className="space-y-4">
            <label className="flex items-center gap-2 text-sm text-black">
              <input type="checkbox" name="newsletterSignupOn" defaultChecked={settings.newsletterSignupOn} className="h-4 w-4 accent-black" />
              Show the sign-up form at the bottom of every shop page
            </label>
            <div>
              <label htmlFor="newsletterTitle" className={labelClass}>
                Heading
              </label>
              <input id="newsletterTitle" name="newsletterTitle" defaultValue={settings.newsletterTitle} maxLength={80} className={inputClass} />
            </div>
            <div>
              <label htmlFor="newsletterText" className={labelClass}>
                Short text
              </label>
              <textarea id="newsletterText" name="newsletterText" defaultValue={settings.newsletterText} maxLength={250} rows={2} className={inputClass} />
              <p className="mt-1 text-xs text-neutral-500">Say what people get and how often. Leave empty to hide it.</p>
            </div>
            <SubmitButton>Save</SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}
