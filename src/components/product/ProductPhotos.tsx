"use client";

import { productPhotoProps } from "@/lib/product-photo";
import type { ProductImage } from "@/lib/types";
import { useVariantChoice } from "./VariantChoice";

const fileOf = (url: string) => url.split(/[?#]/)[0];

/**
 * The photos on the product page. The photo of the chosen colour comes first; photos that belong to
 * another colour are left out (each colour button shows its own small photo).
 */
export function ProductPhotos({ images, title }: { images: ProductImage[]; title: string }) {
  const { variants, variant } = useVariantChoice();
  const chosen = variant?.image ?? null;
  const ofVariants = new Set(variants.flatMap((v) => (v.image ? [fileOf(v.image.url)] : [])));
  const shown = chosen ? [chosen, ...images.filter((img) => !ofVariants.has(fileOf(img.url)))] : images;

  return (
    <div className="space-y-4">
      {shown.map((img, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={img.url}
          src={img.url}
          alt={img.altText ?? title}
          loading={i === 0 ? "eager" : "lazy"}
          {...productPhotoProps(img.url, "aspect-[4/5] w-full object-cover")}
        />
      ))}
    </div>
  );
}
