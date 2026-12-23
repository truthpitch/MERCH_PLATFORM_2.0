// Guesses a product's colour from its photo, for products whose Shopify data doesn't name one.
// Used in the browser on Admin → Products; the admin checks the suggestion before saving it.

/** The plain colour (slug from src/lib/colors.ts) closest to an RGB value. */
export function nameRgb(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const l = (max + min) / 510;
  if (l < 0.09 || (chroma < 14 && l < 0.22)) return "black";
  if ((chroma < 14 && l > 0.84) || (chroma < 20 && l > 0.92)) return "white";
  if (chroma < 14) return "grey";

  const s = chroma / 255 / (1 - Math.abs(2 * l - 1));
  const sector = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  const h = sector * 60;
  if (h >= 345 || h < 12) return l < 0.32 ? "burgundy" : l > 0.65 ? "pink" : "red";
  if (h < 36) return l > 0.6 && s < 0.6 ? "beige" : l > 0.42 && s > 0.6 ? "orange" : "brown";
  if (h < 68) return s > 0.45 && l > 0.38 ? "yellow" : l > 0.55 ? "beige" : h < 48 ? "brown" : "green";
  if (h < 165) return "green";
  if (h < 200) return l > 0.65 ? "blue" : "teal";
  if (h < 255) return l < 0.27 ? "navy" : "blue";
  if (h < 300) return "purple";
  return l < 0.32 ? "burgundy" : "pink";
}

/**
 * The colour in the middle of the photo, where the garment is. The median ignores a print, as long as
 * it covers less than half of that area. Null when the middle is see-through.
 */
export function colorFromPixels(data: Uint8ClampedArray, width: number, height: number): string | null {
  const channels: number[][] = [[], [], []];
  for (let y = Math.floor(height * 0.35); y < height * 0.8; y++) {
    for (let x = Math.floor(width * 0.3); x < width * 0.7; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      channels.forEach((c, n) => c.push(data[i + n]));
    }
  }
  if (channels[0].length < 20) return null;
  const [r, g, b] = channels.map((c) => c.sort((a, z) => a - z)[c.length >> 1]);
  return nameRgb(r, g, b);
}

/** Loads a small version of the photo and guesses its colour. Null when it can't be read. */
export async function colorFromPhoto(url: string): Promise<string | null> {
  try {
    const src = new URL(url, window.location.href);
    if (src.hostname === "cdn.shopify.com") src.searchParams.set("width", "120");
    const img = new Image();
    // Shopify's image server allows this; without it the browser won't let us read the pixels. The
    // extra parameter avoids a cached copy that was loaded without that permission.
    if (src.origin !== window.location.origin) {
      img.crossOrigin = "anonymous";
      src.searchParams.set("tp", "color");
    }
    img.src = src.href;
    await img.decode();
    const width = 80;
    const height = Math.max(1, Math.round((width * (img.naturalHeight || 100)) / (img.naturalWidth || 100)));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, width, height);
    return colorFromPixels(ctx.getImageData(0, 0, width, height).data, width, height);
  } catch {
    return null;
  }
}
