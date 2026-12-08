// Texts at the top of the /blog page, edited in admin → Blog.
export const DEFAULT_BLOG_HEADING = {
  label: "Blog",
  title: "Stories & guides",
  intro: "Stories, guides and news from TruthPitch: the ideas behind our designs, how our merch is made and how to care for it.",
};

export const BLOG_HEADING_LIMITS = { label: 40, title: 80, intro: 300 };

/** The blog page's heading texts; the title and intro fall back to the defaults when empty. */
export function blogHeading(s: { blogLabel?: string; blogTitle?: string; blogIntro?: string } | null) {
  return {
    label: s?.blogLabel ?? DEFAULT_BLOG_HEADING.label, // may be empty on purpose: then it's hidden
    title: s?.blogTitle?.trim() || DEFAULT_BLOG_HEADING.title,
    intro: s?.blogIntro ?? DEFAULT_BLOG_HEADING.intro, // may be empty on purpose: then it's hidden
  };
}
