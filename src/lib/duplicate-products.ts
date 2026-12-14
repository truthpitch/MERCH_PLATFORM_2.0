import type { Product } from "./types";

/**
 * Products that look like the same product listed more than once in Shopify: the same title
 * (ignoring case and spaces), or the same handle with "-1", "-2" … added, which is what Shopify does
 * when a product is created again (e.g. by a Printful re-sync). Returns groups of 2+ products.
 */
export function findDuplicateProducts(products: Pick<Product, "handle" | "title">[]) {
  const handles = new Set(products.map((p) => p.handle));
  const titleKey = (title: string) => title.toLowerCase().replace(/\s+/g, " ").trim();
  // A "-2" handle belongs with its original, but only if that original exists (so "poster-2026" is fine).
  const original = (handle: string) => {
    const base = handle.replace(/-\d+$/, "");
    return base !== handle && handles.has(base) ? base : handle;
  };
  const byHandle = new Map(products.map((p) => [p.handle, p]));
  const groups = new Map<string, typeof products>();
  for (const p of products) {
    const k = titleKey(byHandle.get(original(p.handle))!.title);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}
