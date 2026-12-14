import type { Product } from "./types";

/**
 * Products that share the same title (ignoring case and spaces), so they look like duplicates in the
 * shop. Often the same design in another colour, saved as a separate product. Only the title counts:
 * a handle ending in "-1" just means Shopify needed a unique web address, and is fine once the titles
 * differ. Returns groups of 2+ products.
 */
export function findDuplicateProducts(products: Pick<Product, "handle" | "title">[]) {
  const groups = new Map<string, typeof products>();
  for (const p of products) {
    const k = p.title.toLowerCase().replace(/\s+/g, " ").trim();
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}
