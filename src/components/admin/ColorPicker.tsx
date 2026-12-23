import { SHOP_COLORS, colorLabel, type ColorMatch } from "@/lib/colors";

/**
 * The Colour cell of one product on Admin → Products: a fold-out list of colours to tick (a product
 * can come in several). Nothing ticked = automatic. CategoryBulkForm counts and saves the changes, and
 * fills in photo suggestions for the pickers marked data-needs-color.
 */
export function ColorPicker({ handle, title, photo, saved, auto }: { handle: string; title: string; photo: string; saved: string[]; auto: ColorMatch }) {
  const names = (slugs: string[]) => slugs.map(colorLabel).join(", ");
  const missing = saved.length === 0 && auto.colors.length === 0;
  const automatic = `Automatic (${missing ? "none" : names(auto.colors)})`;
  return (
    <div data-color-picker="" data-photo={photo} data-needs-color={missing ? "" : undefined}>
      <details className="group w-52 border border-neutral-300 bg-white text-sm text-black has-[[data-changed]]:border-amber-500 has-[[data-changed]]:bg-amber-50">
        <summary aria-label={`Colours for ${title}`} className="flex cursor-pointer list-none items-center justify-between gap-2 px-2 py-1.5 [&::-webkit-details-marker]:hidden">
          {/* CategoryBulkForm keeps this in step with the ticked colours. */}
          <span data-ticked="" data-automatic={automatic}>
            {saved.length > 0 ? names(saved) : automatic}
          </span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="shrink-0 transition-transform group-open:rotate-180">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 border-t border-neutral-200 p-2">
          {SHOP_COLORS.map((c) => (
            <label key={c.slug} className="flex cursor-pointer items-center gap-1.5 text-xs">
              <input type="checkbox" name={`color:${handle}`} value={c.slug} defaultChecked={saved.includes(c.slug)} className="accent-black" />
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-neutral-300" style={{ backgroundColor: c.hex }} />
              {c.label}
            </label>
          ))}
        </div>
      </details>
      <p className="mt-1.5 max-w-[13rem] text-xs text-neutral-500">
        {saved.length > 0
          ? "Chosen by hand. Untick all for automatic."
          : missing
            ? "No colour found: tick one, or use the photo suggestion."
            : auto.source === "option"
              ? "Automatic, from the colours in Shopify."
              : auto.source === "file"
                ? "Automatic, from the photo's file name (Printful)."
                : "Automatic, from the title."}
      </p>
      {saved.length === 0 && auto.unknown.length > 0 && (
        <p className="mt-1 max-w-[13rem] text-xs font-medium text-amber-700">Not recognised: {auto.unknown.join(", ")}</p>
      )}
      <p data-suggestion="" hidden className="mt-1 max-w-[13rem] text-xs font-medium text-amber-700" />
    </div>
  );
}
