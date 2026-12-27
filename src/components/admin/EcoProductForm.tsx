"use client";

import type { EcoProduct } from "@prisma/client";
import { useRef, useState, useTransition } from "react";
import { saveEcoProductAction } from "@/app/admin/eco-actions";
import { ADVICE, BLOCKED_MESSAGE, certificateList, isBlocked } from "@/lib/eco-products";
import { Card } from "./Card";
import { SizeReminder } from "./EcoLabels";
import { inputClass, labelClass } from "./styles";

/** Every field of an eco product. Without a product it adds a new one. */
export function EcoProductForm({ product: p, categories }: { product?: EcoProduct; categories: string[] }) {
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const [stated, setStated] = useState(p?.euCertificateStated ?? false);
  const [verified, setVerified] = useState(p?.certificateVerified ?? false);
  const [inShop, setInShop] = useState(p?.inShop ?? false);
  const [sizeStandard, setSizeStandard] = useState(p?.sizeStandard ?? "");
  const errors = useRef<HTMLDivElement>(null);
  const blocked = isBlocked({ euCertificateStated: stated, certificateVerified: verified });

  // Submitted by hand instead of with <form action>, which would empty the form when there's an error.
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    start(async () => {
      let found: string[];
      try {
        found = (await saveEcoProductAction(data)) ?? [];
      } catch (err) {
        if (String((err as { digest?: string })?.digest).startsWith("NEXT_")) throw err;
        found = ["Couldn't save. Check your connection and try again."];
      }
      setProblems(found);
      if (found.length > 0) requestAnimationFrame(() => errors.current?.focus());
    });
  };

  const field = (name: string, label: string, value: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input name={name} defaultValue={value} className={inputClass} {...props} />
      {hint && <span className="mt-1 block text-xs text-neutral-600">{hint}</span>}
    </label>
  );
  const area = (name: string, label: string, value: string, max: number, hint?: string) => (
    <label className="block sm:col-span-2">
      <span className={labelClass}>{label}</span>
      <textarea name={name} defaultValue={value} rows={3} maxLength={max} className={inputClass} />
      {hint && <span className="mt-1 block text-xs text-neutral-600">{hint}</span>}
    </label>
  );
  const box = (name: string, label: string, checked: boolean, onChange: (v: boolean) => void, disabled = false) => (
    <label className={`flex items-center gap-2 text-sm ${disabled ? "text-neutral-500" : "text-black"}`}>
      <input type="checkbox" name={name} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-black" />
      {label}
    </label>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      {problems.length > 0 && (
        <div ref={errors} tabIndex={-1} role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 outline-none">
          <p className="font-medium">Not saved:</p>
          <ul className="list-inside list-disc">
            {problems.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}
      {p && <input type="hidden" name="id" value={p.id} />}

      <Card title="Your shop">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Advice</span>
            <select name="advice" defaultValue={p?.advice ?? "later"} className={inputClass}>
              {ADVICE.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          {field("shopifyProductUrl", "Shopify product link", p?.shopifyProductUrl ?? "", { type: "url", maxLength: 500, placeholder: "https://" }, "Optional.")}
          <div className="flex flex-col gap-3 sm:col-span-2">
            {box("euCertificateStated", "Printful states the certificate for EU production", stated, setStated)}
            {box("certificateVerified", "Certificate verified: I have seen the certificate for EU production", verified, setVerified)}
            {box("inShop", "In shop", inShop, setInShop, blocked && !inShop)}
            {blocked && <p className="border border-orange-300 bg-orange-50 px-3 py-2 text-sm text-orange-900">⚠ {BLOCKED_MESSAGE}</p>}
          </div>
          {area("internalNotes", "Internal notes", p?.internalNotes ?? "", 5000, "Optional. Only visible here.")}
        </div>
      </Card>

      <Card title="Product details">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">{field("name", "Name", p?.name ?? "", { required: true, maxLength: 200 })}</div>
          <div className="sm:col-span-2">{field("printfulUrl", "Printful link", p?.printfulUrl ?? "", { type: "url", required: true, maxLength: 500, placeholder: "https://" })}</div>
          {field("priceEur", "Printful price (€)", p?.priceEur?.toFixed(2) ?? "", { inputMode: "decimal", maxLength: 10 }, "Catalogue price including VAT, excluding shipping. Not your selling price.")}
          {field("priceCheckedOn", "Price checked on", p?.priceCheckedOn ?? "", { type: "date" })}
          {area("materialEu", "Material (EU production)", p?.materialEu ?? "", 500, "Exactly as Printful states it, with percentages.")}
          {field("certificates", "Certificates", p ? certificateList(p.certificates).join(", ") : "", { maxLength: 500 }, "Used by the filter. Separate with commas, e.g. GOTS, OCS.")}
          {field("certificateLabel", "Certificate label", p?.certificateLabel ?? "", { maxLength: 200 }, "Shown in the list, with any remarks. Empty = the certificates above.")}
          {field("category", "Category", p?.category ?? "", { required: true, maxLength: 80, list: "eco-categories" })}
          <datalist id="eco-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {field("sizes", "Sizes", p?.sizes ?? "", { maxLength: 500 })}
          <div>
            <label className="block">
              <span className={labelClass}>Size standard</span>
              <select name="sizeStandard" value={sizeStandard} onChange={(e) => setSizeStandard(e.target.value)} className={inputClass}>
                <option value="">Not stated</option>
                <option value="US">US</option>
                <option value="EU">EU</option>
              </select>
            </label>
            <SizeReminder sizeStandard={sizeStandard} />
          </div>
          {field("sortOrder", "List order", p ? String(p.sortOrder) : "", { inputMode: "numeric", maxLength: 6 }, p ? undefined : "Leave empty to add it at the end.")}
          {area("note", "Note", p?.note ?? "", 3000)}
        </div>
      </Card>

      <div>
        <button type="submit" disabled={pending} className="bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-400">
          {pending ? "Saving…" : p ? "Save" : "Add product"}
        </button>
      </div>
    </form>
  );
}
