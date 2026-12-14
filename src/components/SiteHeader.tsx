import Link from "next/link";
import { Suspense } from "react";
import { CookieSettingsLink } from "./CookieBanner";
import { DesktopNav } from "./header/DesktopNav";
import { HeaderIcons } from "./header/HeaderIcons";
import { LanguageSelect } from "./header/LanguageSelect";
import { MenuDrawer } from "./header/MenuDrawer";
import { SearchForm } from "./header/SearchForm";
import { NewsletterSignup } from "./NewsletterSignup";
import { ThemePicker } from "./header/ThemePicker";
import { InstagramIcon, ThreadsIcon } from "./SocialIcons";

/**
 * Menu bar, built mobile first.
 *
 * Phone / tablet (< 1024px):
 *   [☰ TRUTHPITCH]   [🌐 EN ⌄ 🎨]   [👤 ♡ 🛒]      ← sticks to the top
 *   [ Search products               🔍 ]
 *
 * Desktop (≥ 1024px), one row:
 *   [TRUTHPITCH  SHOP ⌄  ABOUT  BLOG  CONTACT]  [ Search 🔍 ]  [🌐 EN ⌄ 🎨]  [👤 ♡ 🛒]
 */
export function SiteHeader({
  cartCount,
  signedIn,
  themeDefault,
  themeLocked,
}: {
  cartCount: number;
  signedIn: boolean;
  themeDefault: string;
  themeLocked: boolean;
}) {
  return (
    <>
      {/* No backdrop blur here: it would trap the slide-out menu inside the bar. */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6 lg:gap-8">
          <div className="flex min-w-0 items-center gap-1 sm:gap-2 lg:gap-10">
            <MenuDrawer signedIn={signedIn} />
            <Link
              href="/"
              className="notranslate shrink-0 text-[13px] font-bold tracking-[0.18em] text-black max-[359px]:text-xs max-[359px]:tracking-[0.1em] sm:text-sm sm:tracking-[0.3em]"
            >
              TRUTHPITCH
            </Link>
            <DesktopNav />
          </div>

          <div className="hidden min-w-0 flex-1 justify-end lg:flex">
            <Suspense fallback={<div className="h-10 w-full max-w-sm" />}>
              <SearchForm id="site-search-desktop" className="h-10 w-full max-w-sm" />
            </Suspense>
          </div>

          <div className="flex items-center self-stretch px-0.5 sm:px-1">
            <LanguageSelect />
            {/* Hidden when the admin fixed the theme (admin → Theme). */}
            {!themeLocked && <ThemePicker defaultTheme={themeDefault} />}
          </div>

          <HeaderIcons cartCount={cartCount} signedIn={signedIn} />
        </div>
      </header>

      <div className="border-b border-neutral-200 bg-neutral-50 px-3 py-2 sm:px-6 lg:hidden">
        <Suspense fallback={<div className="h-11" />}>
          <SearchForm id="site-search" className="mx-auto h-11 w-full max-w-6xl" />
        </Suspense>
      </div>
    </>
  );
}

const FOOTER_LINKS = [
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/our-promise", label: "Our promise" },
  { href: "/contact", label: "Contact us" },
  { href: "/shipping-policy", label: "Shipping" },
  { href: "/refund-policy", label: "Refund policy" },
  { href: "/privacy-policy", label: "Privacy policy" },
  { href: "/cookie-policy", label: "Cookie policy" },
  { href: "/terms-of-service", label: "Terms of service" },
  { href: "/legal-notice", label: "Legal notice" },
];

/** Footer with the legal links and, when set in admin → Contact, Instagram and Threads icons. */
export function SiteFooter({
  instagramUrl = "",
  threadsUrl = "",
  newsletter,
  showOurPromise = false,
}: {
  instagramUrl?: string;
  threadsUrl?: string;
  /** Link to /our-promise, once it's switched on in admin → Legal. */
  showOurPromise?: boolean;
  /** Newsletter sign-up above the footer; null = hidden (admin → Newsletter). */
  newsletter?: { title: string; text: string } | null;
}) {
  const socials = [
    { href: instagramUrl, label: "TruthPitch on Instagram", Icon: InstagramIcon },
    { href: threadsUrl, label: "TruthPitch on Threads", Icon: ThreadsIcon },
  ].filter((s) => s.href);
  return (
    <footer className="mt-24 border-t border-neutral-200">
      {newsletter && <NewsletterSignup title={newsletter.title} text={newsletter.text} />}
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 text-xs text-neutral-500 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          {socials.length > 0 && (
            <ul className="mb-3 flex items-center gap-1" aria-label="Follow TruthPitch">
              {socials.map(({ href, label, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer me"
                    aria-label={label}
                    title={label}
                    className="-ml-2 flex h-10 w-10 items-center justify-center text-neutral-600 transition-colors hover:text-black"
                  >
                    <Icon className="h-[22px] w-[22px]" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p>© {new Date().getFullYear()} TruthPitch. All rights reserved.</p>
          <p>Printed on demand. Secure checkout by Shopify.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {FOOTER_LINKS.filter((l) => l.href !== "/our-promise" || showOurPromise).map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="underline underline-offset-2 hover:text-black">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <CookieSettingsLink className="underline underline-offset-2 hover:text-black" />
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
