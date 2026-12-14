import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PolicyPage } from "@/components/PolicyPage";
import { isAdmin } from "@/lib/auth";
import { ourPromise } from "@/lib/our-promise";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Our promise",
  description: "What TruthPitch products are made of: organic cotton, the certifications, made to order and the packaging we use.",
  alternates: { canonical: "/our-promise" },
};

/** The facts about materials, certifications and packaging. Edited and switched on at admin → Legal. */
export default async function OurPromisePage() {
  const s = await getSettings();
  // Hidden until switched on; the admin can still preview it.
  const preview = !s.ourPromiseOn;
  if (preview && !(await isAdmin())) notFound();
  return (
    <>
      {preview && (
        <p className="mx-auto mt-6 max-w-3xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Preview: this page is hidden from visitors. Switch it on in Admin → Legal → Our promise.
        </p>
      )}
      <PolicyPage title="Our promise" label="Materials & packaging" text={ourPromise(s)} />
    </>
  );
}
