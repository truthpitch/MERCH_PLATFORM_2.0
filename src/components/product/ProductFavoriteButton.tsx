"use client";

import { FavoriteButton } from "@/components/favorites/FavoritesProvider";
import { favoriteItem, variantColorKey } from "@/lib/product-colors";
import { useVariantChoice } from "./VariantChoice";

/** "Add to favorites" on the product page: saves the product in the colour that's chosen now. */
export function ProductFavoriteButton({ handle, title }: { handle: string; title: string }) {
  const { variant } = useVariantChoice();
  return <FavoriteButton item={favoriteItem(handle, variantColorKey(variant))} title={title} variant="full" />;
}
