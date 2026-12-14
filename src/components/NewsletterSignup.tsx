"use client";

import Link from "next/link";
import { useActionState } from "react";
import { newsletterSignupAction, type SignupState } from "@/app/newsletter/actions";

/** Newsletter sign-up in the shop footer. The address is only added after the emailed link is clicked. */
export function NewsletterSignup({ title, text }: { title: string; text: string }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(newsletterSignupAction, {});

  return (
    <section aria-labelledby="newsletter-title" className="border-b border-neutral-200">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-2 md:items-center">
        <div>
          <h2 id="newsletter-title" className="text-lg font-semibold tracking-tight text-black">
            {title}
          </h2>
          {text && <p className="mt-1 text-sm text-neutral-600">{text}</p>}
        </div>
        {state.ok ? (
          <p role="status" className="border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
            <strong className="text-black">Almost done!</strong> Check your inbox and click the link in our email to confirm your sign-up.
          </p>
        ) : (
          <form action={action} noValidate>
            {/* Honeypot for bots: hidden from people and screen readers. */}
            <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <div className="search-bar flex h-11 min-w-0 overflow-hidden border border-neutral-300 bg-white focus-within:border-black">
              <input
                id="newsletter-email"
                name="email"
                type="email"
                required
                maxLength={200}
                defaultValue={state.email}
                placeholder="Your email address"
                autoComplete="email"
                aria-invalid={Boolean(state.error)}
                aria-describedby={state.error ? "newsletter-error" : "newsletter-note"}
                className="min-w-0 flex-1 bg-transparent px-3 text-base text-black outline-none placeholder:text-neutral-400 sm:text-sm"
              />
              <button type="submit" disabled={pending} className="shrink-0 bg-black px-5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60">
                {pending ? "Signing up…" : "Sign up"}
              </button>
            </div>
            {state.error ? (
              <p id="newsletter-error" role="alert" className="mt-2 text-xs text-red-700">
                {state.error}
              </p>
            ) : (
              <p id="newsletter-note" className="mt-2 text-xs text-neutral-500">
                We&apos;ll email you a link to confirm. See our{" "}
                <Link href="/privacy-policy" className="underline underline-offset-2 hover:text-black">
                  privacy policy
                </Link>
                .
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
