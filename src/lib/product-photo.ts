// How product photos sit on the page (product cards, product page, cart).
//
// 1. Product photos have no background of their own, so a photo with a transparent background
//    (PNG/WebP, e.g. from Printful or Shopify's "Remove background") sits directly on the theme's
//    background, whatever theme is active.
// 2. A JPEG can't be transparent: it always has a background baked in (often white or light grey).
//    In light themes such photos are blended into the page ("multiply"), so a white or light
//    background melts into the theme colour. Dark themes put them on a soft tile instead, because
//    blending would make them dark. The CSS lives in globals.css and lib/themes.ts.

/** True when the photo surely has a solid background (JPEG: no transparency possible). */
export function hasSolidBackground(url: string): boolean {
  const path = url.split(/[?#]/)[0].toLowerCase();
  return /\.(jpe?g)$/.test(path) || /[?&]format=p?jpg\b/i.test(url);
}

/** Props for a product <img>: the shared class, plus a marker for photos with a solid background. */
export function productPhotoProps(url: string, className = ""): { className: string; "data-solid"?: "" } {
  return {
    className: `product-photo ${className}`.trim(),
    ...(hasSolidBackground(url) ? { "data-solid": "" as const } : {}),
  };
}
