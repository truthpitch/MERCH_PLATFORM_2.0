// The website's name in browser tabs, bookmarks and search results (admin → SEO & Traffic).
// Home page: the full site title ("TruthPitch — Merch"). Other pages: "<page> — <suffix>".

export const DEFAULT_SITE_TITLE = "TruthPitch — Merch";
export const DEFAULT_TITLE_SUFFIX = "TruthPitch";
export const DEFAULT_SITE_DESCRIPTION = "Official TruthPitch merch. Clean essentials, printed on demand.";

type TitleSettings = { siteTitle?: string | null; siteTitleSuffix?: string | null; siteDescription?: string | null } | null | undefined;

export function siteTitles(s: TitleSettings) {
  return {
    home: s?.siteTitle?.trim() || DEFAULT_SITE_TITLE,
    // An empty suffix is allowed: then pages show only their own title.
    suffix: s?.siteTitleSuffix == null ? DEFAULT_TITLE_SUFFIX : s.siteTitleSuffix.trim(),
    description: s?.siteDescription?.trim() || DEFAULT_SITE_DESCRIPTION,
  };
}

/** "About" + "TruthPitch" → "About — TruthPitch" (or just "About" without a suffix). */
export const withSuffix = (title: string, suffix: string) => (suffix ? `${title} — ${suffix}` : title);
