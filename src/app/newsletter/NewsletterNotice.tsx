import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

/**
 * A small standalone page for the newsletter links in emails (confirm, unsubscribe).
 * These pages live outside the shop layout on purpose: they keep working in maintenance mode.
 */
export function NewsletterNotice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-4 py-16 text-[#0a0a0a]">
      <div className="w-full max-w-md text-center">
        <Link href="/" className="text-sm font-bold uppercase tracking-[0.35em]">
          {SITE_NAME}
        </Link>
        <h1 className="mt-10 text-2xl font-semibold tracking-tight">{title}</h1>
        <div className="mt-4 space-y-4 text-neutral-600">{children}</div>
        <Link href="/" className="mt-10 inline-block bg-black px-6 py-3 text-sm font-medium text-white hover:bg-neutral-800">
          Go to the shop
        </Link>
      </div>
    </main>
  );
}
