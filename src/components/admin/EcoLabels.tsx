// Small pieces shared by the eco products table and the details page.
import { isBlocked } from "@/lib/eco-products";

export const ADVICE_COLORS: Record<string, string> = {
  start: "border-green-300 bg-green-100 text-green-900",
  later: "border-blue-300 bg-blue-100 text-blue-900",
  verify_first: "border-orange-300 bg-orange-100 text-orange-900",
};

export const priceText = (price: number | null) => (price === null ? "–" : `€${price.toFixed(2)}`);

export const checkedText = (date: string | null) =>
  date ? `checked ${new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}` : "check date unknown";

/** Warning for products whose recycling certificate Printful only states for US production. */
export function CertificateWarning({ product }: { product: { euCertificateStated: boolean; certificateVerified: boolean; inShop: boolean } }) {
  if (product.euCertificateStated) return null;
  if (!isBlocked(product)) return <p className="text-xs text-neutral-600">⚠ Certificate stated for US production only. You verified the EU certificate.</p>;
  return (
    <p className="text-xs font-medium text-orange-800">
      ⚠ Certificate stated for US production only.{product.inShop && " This product is in shop without a verified EU certificate!"}
    </p>
  );
}

export function SizeReminder({ sizeStandard }: { sizeStandard: string | null }) {
  if (sizeStandard !== "US") return null;
  return <p className="text-xs text-neutral-600">US sizes: EU customers should order a size down</p>;
}
