"use client";

import { SHOP_COLORS, colorsFromName, isColorOption } from "@/lib/colors";
import type { ProductVariant } from "@/lib/types";
import { useVariantChoice } from "./VariantChoice";

const valueOf = (v: ProductVariant, option: string) => v.selectedOptions?.find((o) => o.name === option)?.value ?? "";

/** A small version of the photo; other hosts than Shopify's get the photo as it is. */
function thumbnail(url: string): string {
  if (!url.startsWith("https://cdn.shopify.com/")) return url;
  const small = new URL(url);
  small.searchParams.set("width", "120");
  return small.href;
}

/** The item in this colour, next to the colour's name. Without a photo: a dot in the nearest plain colour. */
function ColorSample({ name, photo }: { name: string; photo: string | undefined }) {
  // Always on a light tile, so dark items stay visible on the chosen (black) button too.
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={thumbnail(photo)} alt="" className="h-12 w-10 shrink-0 object-cover" style={{ backgroundColor: "#f4f4f4" }} />;
  }
  const hexes = colorsFromName(name).flatMap((slug) => SHOP_COLORS.find((c) => c.slug === slug)?.hex ?? []);
  if (hexes.length === 0) return null;
  const background = hexes.length === 1 ? hexes[0] : `linear-gradient(135deg, ${hexes[0]} 50%, ${hexes[1]} 50%)`;
  return <span aria-hidden className="h-5 w-5 shrink-0 rounded-full border border-neutral-300" style={{ background }} />;
}

/**
 * The buttons to choose a variant: one row per option (Color, Size …). `aside` sits at the right of
 * the first row's heading; `onChoose` runs after every choice.
 */
export function VariantOptions({ aside, onChoose }: { aside?: React.ReactNode; onChoose?: () => void }) {
  const { variants, variant, choose } = useVariantChoice();
  if (!variant) return null;

  const options = variant.selectedOptions ?? [];
  const colorOption = options.find((o) => isColorOption(o.name))?.name;
  // Colour first: the sizes below it then show what is in stock in that colour.
  const names = options.map((o) => o.name).sort((a, b) => Number(b === colorOption) - Number(a === colorOption));

  /** The best variant for a click: in stock, and otherwise as close as possible to the current choice. */
  function target(option: string, value: string): ProductVariant | undefined {
    const same = (v: ProductVariant) => names.filter((n) => n !== option && valueOf(v, n) === valueOf(variant!, n)).length;
    return variants
      .filter((v) => valueOf(v, option) === value)
      .filter((v) => option === colorOption || !colorOption || valueOf(v, colorOption) === valueOf(variant!, colorOption))
      .sort((a, b) => Number(b.availableForSale) - Number(a.availableForSale) || same(b) - same(a))[0];
  }

  const button = (key: string, active: boolean, to: ProductVariant | undefined, content: React.ReactNode, className: string) => (
    <button
      key={key}
      type="button"
      aria-pressed={active}
      disabled={!to?.availableForSale}
      onClick={() => {
        if (to) choose(to.id);
        onChoose?.();
      }}
      className={`min-w-12 border text-sm transition-colors disabled:cursor-not-allowed disabled:text-neutral-300 disabled:line-through ${className} ${
        active ? "border-black bg-black text-white" : "border-neutral-300 text-neutral-800 hover:border-black"
      }`}
    >
      {content}
    </button>
  );
  const heading = (label: string, value: string, first: boolean) => (
    <div className="mb-2 flex items-baseline justify-between gap-4">
      <p className="text-xs uppercase tracking-wider text-neutral-500">
        {label}
        {value && <span className="normal-case tracking-normal text-black">: {value}</span>}
      </p>
      {first && aside}
    </div>
  );

  // No option names known: one row with the variants' own titles.
  if (names.length === 0) {
    return (
      <div>
        {heading("Option", "", true)}
        <div className="flex flex-wrap gap-2">{variants.map((v) => button(v.id, v.id === variant.id, v, v.title, "px-3 py-2"))}</div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {names.map((name, i) => {
        const isColor = name === colorOption;
        const values = [...new Set(variants.map((v) => valueOf(v, name)))].filter(Boolean);
        return (
          <div key={name} role="group" aria-label={name}>
            {heading(name, isColor ? valueOf(variant, name) : "", i === 0)}
            <div className="flex flex-wrap gap-2">
              {values.map((value) => {
                const photo = isColor ? variants.find((v) => valueOf(v, name) === value && v.image)?.image?.url : undefined;
                return button(
                  value,
                  valueOf(variant, name) === value,
                  target(name, value),
                  isColor ? (
                    <>
                      <ColorSample name={value} photo={photo} />
                      <span>{value}</span>
                    </>
                  ) : (
                    value
                  ),
                  isColor ? `flex items-center gap-2.5 text-left ${photo ? "py-1 pl-1 pr-3" : "px-3 py-2"}` : "px-3 py-2",
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
