import type { Metadata } from "next";
import Link from "next/link";
import { PostCard } from "@/components/blog/PostCard";
import { getPublishedPosts } from "@/lib/blog";
import { getSettings } from "@/lib/settings";
import { blogHeading } from "@/lib/blog-heading";
import { siteTitles, withSuffix } from "@/lib/site-title";

type Props = { searchParams: Promise<{ page?: string; tag?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page, tag } = await searchParams;
  const n = Math.max(1, Math.floor(Number(page)) || 1);
  const title = tag ? `Blog: ${tag}` : n > 1 ? `Blog, page ${n}` : "Blog";
  const settings = await getSettings().catch(() => null);
  const { suffix } = siteTitles(settings);
  const { intro } = blogHeading(settings);
  const description = intro || undefined;
  return {
    title,
    description,
    // Page 1 without filters is the main blog address; other pages point search engines to themselves.
    alternates: { canonical: tag ? `/blog?tag=${encodeURIComponent(tag)}` : n > 1 ? `/blog?page=${n}` : "/blog", types: { "application/rss+xml": "/blog/rss.xml" } },
    openGraph: { title: withSuffix(title, suffix), description, url: "/blog", type: "website" },
  };
}

export default async function BlogPage({ searchParams }: Props) {
  const sp = await searchParams;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const tag = sp.tag?.trim().slice(0, 50) || undefined;
  const [{ posts, pages }, settings] = await Promise.all([getPublishedPosts(page, tag), getSettings().catch(() => null)]);
  const heading = blogHeading(settings);
  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    if (tag) p.set("tag", tag);
    if (n > 1) p.set("page", String(n));
    const qs = p.toString();
    return `/blog${qs ? `?${qs}` : ""}`;
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="max-w-2xl">
        {heading.label && <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">{heading.label}</p>}
        <h1 className="text-3xl font-semibold tracking-tight text-black sm:text-4xl">{tag ? `Posts about “${tag}”` : heading.title}</h1>
        {heading.intro && <p className="mt-4 whitespace-pre-line text-neutral-600">{heading.intro}</p>}
        {tag && (
          <Link href="/blog" className="mt-4 inline-block text-sm text-black underline underline-offset-4">
            ← All posts
          </Link>
        )}
      </header>

      {posts.length === 0 ? (
        <p className="mt-12 text-neutral-600">{tag ? "No posts with this tag yet." : "New posts are coming soon."}</p>
      ) : (
        <div className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Blog pages" className="mt-16 flex items-center justify-between border-t border-neutral-200 pt-6 text-sm">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} rel="prev" className="text-black underline underline-offset-4">
              ← Newer posts
            </Link>
          ) : (
            <span />
          )}
          <span className="text-neutral-500">
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={pageHref(page + 1)} rel="next" className="text-black underline underline-offset-4">
              Older posts →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}
