"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { ProductVariant } from "@/lib/types";

// The chosen variant (colour, size …) of the product on the page. Shared by the buttons (AddToCart)
// and the photos (ProductPhotos), so that choosing a colour also shows the photo of that colour.

type Choice = { variants: ProductVariant[]; variant: ProductVariant | undefined; choose: (id: string) => void };

const ChoiceContext = createContext<Choice>({ variants: [], variant: undefined, choose: () => {} });

export function VariantChoiceProvider({ variants, children }: { variants: ProductVariant[]; children: React.ReactNode }) {
  const [id, choose] = useState<string | null>(null);
  const value = useMemo(
    () => ({ variants, variant: variants.find((v) => v.id === id) ?? variants.find((v) => v.availableForSale) ?? variants[0], choose }),
    [variants, id],
  );
  return <ChoiceContext value={value}>{children}</ChoiceContext>;
}

export const useVariantChoice = () => useContext(ChoiceContext);
