// One product in one of its colours, e.g. for favorites: "organic-ribbed-beanie:burgundy".
import { variantColorName } from "./colors";
import type { Product, ProductVariant } from "./types";

/** A Shopify colour name as used in addresses and saved favorites: "Oxford Navy" → "oxford-navy". */
export function colorKey(name: string | null): string {
  return (name ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const variantColorKey = (v: ProductVariant | undefined) => (v ? colorKey(variantColorName(v)) : "");

/** A saved favorite: the product's handle, plus its colour when it has one. */
export const favoriteItem = (handle: string, color: string) => (color ? `${handle}:${color}` : handle);

export function splitItem(item: string): { handle: string; color: string } {
  const [handle, color = ""] = item.split(":");
  return { handle, color };
}

/** The product's own colour for this key. Unknown or empty: the colour of the product's main photo. */
export function resolveColor(product: Product, color: string): string {
  if (color && product.variants.some((v) => variantColorKey(v) === color)) return color;
  const main = product.featuredImage?.url.split(/[?#]/)[0];
  const pictured = product.variants.find((v) => main && v.image?.url.split(/[?#]/)[0] === main);
  return variantColorKey(pictured ?? product.variants[0]);
}

/** The product as sold in this one colour: that photo, price and stock. */
export function productInColor(product: Product, color: string): { product: Product; colorName: string | null } {
  const variants = color ? product.variants.filter((v) => variantColorKey(v) === color) : [];
  if (variants.length === 0) return { product, colorName: null };
  const cheapest = variants.reduce((a, b) => (Number(b.price.amount) < Number(a.price.amount) ? b : a));
  return {
    colorName: variantColorName(variants[0]),
    product: {
      ...product,
      variants,
      featuredImage: variants.find((v) => v.image)?.image ?? product.featuredImage,
      price: cheapest.price,
      compareAtPrice: cheapest.compareAtPrice,
      availableForSale: variants.some((v) => v.availableForSale),
    },
  };
}
