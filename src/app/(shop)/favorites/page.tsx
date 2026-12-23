import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard, productGridClass } from "@/components/ProductCard";
import { getProducts } from "@/lib/catalog";
import { getCustomerId } from "@/lib/customers";
import { getFavorites } from "@/lib/favorites";
import { productInColor, splitItem } from "@/lib/product-colors";
import { getRatingSummaries } from "@/lib/reviews";

export const metadata: Metadata = { title: "Favorites", robots: { index: false } };

export default async function FavoritesPage() {
  const [items, products, customerId] = await Promise.all([getFavorites(), getProducts(), getCustomerId()]);
  const byHandle = new Map(products.map((p) => [p.handle, p]));
  // Keep the order in which they were saved; skip products that no longer exist.
  const favorites = items.flatMap((item) => {
    const { handle, color } = splitItem(item);
    const product = byHandle.get(handle);
    return product ? [{ item, handle, color, ...productInColor(product, color) }] : [];
  });
  const ratings = await getRatingSummaries([...new Set(favorites.map((f) => f.handle))]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="mb-10 flex items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-black">Favorites</h1>
        <p className="text-sm text-neutral-500">
          {favorites.length} {favorites.length === 1 ? "item" : "items"}
        </p>
      </div>

      {!customerId && (
        <p className="mb-10 border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
          Your favorites are saved on this device.{" "}
          <Link href="/account/login?next=/favorites" className="font-medium text-black underline underline-offset-4">
            Sign in
          </Link>{" "}
          to keep them on every device.
        </p>
      )}

      {favorites.length === 0 ? (
        <div>
          <p className="text-neutral-600">No favorites yet. Tap the heart on any product to save it here.</p>
          <Link href="/products" className="mt-6 inline-block bg-black px-6 py-3 text-sm font-medium text-white hover:bg-neutral-800">
            Browse the shop
          </Link>
        </div>
      ) : (
        <div className={productGridClass}>
          {favorites.map((f) => (
            <ProductCard key={f.item} product={f.product} rating={ratings.get(f.handle)} color={f.colorName ? { key: f.color, name: f.colorName } : undefined} />
          ))}
        </div>
      )}
    </section>
  );
}
