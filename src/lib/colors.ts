// Colours for the shop's Colour filter.
//
// Manufacturers use names like "Light Avio Blue" or "Oxford Navy". Shoppers look for blue or navy, so
// every product is placed under one or more plain colours, based on (in this order):
//   0. the colours ticked for it in the admin (Products tab), if any,
//   1. its Shopify "Color" option (the colours that are in stock),
//   2. a colour at the end of its title ("Truth Exists – Black"),
//   3. the file name of its photo: Printful puts the colour in it ("…-hoodie-french-navy-front-6b12.png"),
//   4. a plain colour anywhere in its title.
// Products where none of these say anything can get a suggestion from their photo in the admin
// (src/lib/photo-color.ts).
import type { Product, ProductVariant } from "./types";

export type ShopColor = { slug: string; label: string; hex: string; words: string[] };

// Shown in this order in the filter. `words` are matched whole, in lower case.
export const SHOP_COLORS: ShopColor[] = [
  { slug: "black", label: "Black", hex: "#111111", words: ["black", "onyx", "jet"] },
  { slug: "white", label: "White", hex: "#ffffff", words: ["white", "snow"] },
  { slug: "grey", label: "Grey", hex: "#9a9a9a", words: ["grey", "gray", "anthracite", "charcoal", "ash", "silver", "graphite", "slate", "asphalt"] },
  { slug: "beige", label: "Beige", hex: "#d8c8ab", words: ["beige", "sand", "cream", "natural", "ecru", "stone", "dust", "oatmeal", "oat", "khaki", "tan", "ivory", "bone", "oyster", "raw"] },
  { slug: "brown", label: "Brown", hex: "#6f4a30", words: ["brown", "mocha", "chocolate", "coffee", "caramel", "camel", "earth", "chestnut"] },
  { slug: "burgundy", label: "Burgundy", hex: "#6b1f2e", words: ["burgundy", "maroon", "bordeaux", "wine", "oxblood"] },
  { slug: "red", label: "Red", hex: "#c8202f", words: ["red", "cardinal", "crimson", "scarlet", "brick"] },
  { slug: "pink", label: "Pink", hex: "#f0a6bd", words: ["pink", "rose", "fuchsia", "magenta", "raspberry"] },
  { slug: "orange", label: "Orange", hex: "#e8752a", words: ["orange", "rust", "terracotta", "coral", "peach", "apricot"] },
  { slug: "yellow", label: "Yellow", hex: "#e3b22f", words: ["yellow", "mustard", "gold", "ochre", "lemon", "butter"] },
  { slug: "green", label: "Green", hex: "#3d6b43", words: ["green", "olive", "forest", "sage", "mint", "moss", "lime", "army", "pistachio"] },
  { slug: "teal", label: "Teal", hex: "#2f7079", words: ["teal", "petrol", "stargazer", "turquoise", "aqua"] },
  { slug: "blue", label: "Blue", hex: "#3f74b5", words: ["blue", "denim", "royal", "indigo", "sky", "cobalt", "azure"] },
  { slug: "navy", label: "Navy", hex: "#1c2a4a", words: ["navy"] },
  { slug: "purple", label: "Purple", hex: "#7a559c", words: ["purple", "lavender", "lilac", "violet", "plum", "mauve", "aubergine"] },
];

const WORD_TO_SLUG = new Map(SHOP_COLORS.flatMap((c) => c.words.map((w) => [w, c.slug] as const)));
// These say more than the other colour word in the name: "Navy Blue" is navy, "Burgundy Red" burgundy.
const SPECIFIC = new Set(["navy", "teal", "burgundy"]);
// In the middle of a title only the plain names count: "Rose" or "Sand" may be part of the design's name.
const PLAIN_WORDS = new Set([...SHOP_COLORS.map((c) => c.label.toLowerCase()), "gray"]);

const inOrder = (slugs: Iterable<string>) => {
  const set = new Set(slugs);
  return SHOP_COLORS.filter((c) => set.has(c.slug)).map((c) => c.slug);
};

/** One colour name → a plain colour: "Oxford Navy" → navy, "Blue Grey" → grey (the last word counts). */
function plainColor(name: string, plainOnly = false): string | null {
  const words = name.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const hits = words.filter((w) => !plainOnly || PLAIN_WORDS.has(w)).flatMap((w) => WORD_TO_SLUG.get(w) ?? []);
  if (hits.length > 0) return hits.find((h) => SPECIFIC.has(h)) ?? hits[hits.length - 1];
  // "Dark Heather" and the like, without a colour word, are grey melange fabrics.
  return !plainOnly && words.includes("heather") ? "grey" : null;
}

/** A manufacturer's colour name → plain colours. Two-tone names ("White/Navy") give both. */
export function colorsFromName(name: string): string[] {
  return inOrder(name.split(/[/&+,]| and /i).flatMap((part) => plainColor(part) ?? []));
}

export const colorLabel = (slug: string) => SHOP_COLORS.find((c) => c.slug === slug)?.label ?? slug;

/** Cleans a stored or submitted list of colours: known ones only, no doubles, in the fixed order. */
export const cleanColors = (slugs: string[]) => inOrder(slugs);

export const isColorOption = (name: string) => /^colou?rs?$|farbe|couleur|kleur/i.test(name.trim());

/** The value of a variant's Color option, or null when it has none. */
export function variantColorName(v: ProductVariant): string | null {
  return v.selectedOptions?.find((o) => isColorOption(o.name))?.value.trim() || null;
}

/** Colours ticked by hand in the admin, keyed by product handle. */
export type ColorOverrides = Map<string, string[]>;

export type ColorMatch = {
  colors: string[];
  source: "admin" | "option" | "title" | "file" | "none";
  /** Shopify colour names that aren't in the list above. */
  unknown: string[];
};

/** The colour in a Printful photo's file name: the words right before "front", "back" and so on. */
function colorFromFileName(url: string | undefined): string | null {
  const name = decodeURIComponent(url?.split(/[?#]/)[0].split("/").pop() ?? "").toLowerCase();
  const before = name.match(/^(.+?)-(?:front|back|left|right)(?:-|\.)/)?.[1];
  // At most three words, so that a word in the garment's own name isn't read as its colour.
  return before ? plainColor(before.split("-").slice(-3).join(" ")) : null;
}

/** Which plain colours a product has, and where that comes from. */
export function explainColors(p: Product, overrides?: ColorOverrides): ColorMatch {
  const chosen = overrides?.get(p.handle);
  if (chosen?.length) return { colors: chosen, source: "admin", unknown: [] };

  const inStock = p.variants.filter((v) => v.availableForSale);
  const names = [...new Set((inStock.length > 0 ? inStock : p.variants).flatMap((v) => variantColorName(v) ?? []))];
  const unknown = names.filter((n) => colorsFromName(n).length === 0);
  const fromOption = inOrder(names.flatMap(colorsFromName));
  if (fromOption.length > 0) return { colors: fromOption, source: "option", unknown };

  const parts = p.title.split(/\s[-–—|]\s|[()]/).map((s) => s.trim()).filter(Boolean);
  // A last part of up to three words is read as a colour name ("Heather Grey"), a longer one is a slogan.
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const fromEnd = last && last.split(/\s+/).length <= 3 ? colorsFromName(last) : [];
  if (fromEnd.length > 0) return { colors: fromEnd, source: "title", unknown };

  const fromFile = colorFromFileName(p.featuredImage?.url);
  if (fromFile) return { colors: [fromFile], source: "file", unknown };

  const inTitle = plainColor(p.title, true);
  if (inTitle) return { colors: [inTitle], source: "title", unknown };

  return { colors: [], source: "none", unknown };
}
