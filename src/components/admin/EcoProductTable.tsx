"use client";

import type { EcoProduct } from "@prisma/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { setEcoAdviceAction, setEcoInShopAction } from "@/app/admin/eco-actions";
import { ADVICE, certificateList, certificateText, isBlocked } from "@/lib/eco-products";
import { ADVICE_COLORS, CertificateWarning, SizeReminder, checkedText, priceText } from "./EcoLabels";
import { inputClass, labelClass, smallButtonClass } from "./styles";

const EMPTY = { q: "", advice: "", category: "", certificate: "", inShop: "", sort: "" };
type Filters = typeof EMPTY;
const KEYS = Object.keys(EMPTY) as (keyof Filters)[];

const detailsUrl = (p: EcoProduct) => `/admin/eco-products/${encodeURIComponent(p.id)}`;
const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

function select(products: EcoProduct[], f: Filters): EcoProduct[] {
  const q = f.q.trim().toLowerCase();
  const found = products.filter(
    (p) =>
      (!q || p.name.toLowerCase().includes(q)) &&
      (!f.advice || p.advice === f.advice) &&
      (!f.category || p.category === f.category) &&
      (!f.certificate || certificateList(p.certificates).includes(f.certificate)) &&
      (!f.inShop || p.inShop === (f.inShop === "yes")),
  );
  const price = (p: EcoProduct, unknown: number) => p.priceEur ?? unknown; // unknown prices always last
  if (f.sort === "name") found.sort((a, b) => a.name.localeCompare(b.name));
  if (f.sort === "name-desc") found.sort((a, b) => b.name.localeCompare(a.name));
  if (f.sort === "price") found.sort((a, b) => price(a, Infinity) - price(b, Infinity) || a.sortOrder - b.sortOrder);
  if (f.sort === "price-desc") found.sort((a, b) => price(b, -1) - price(a, -1) || a.sortOrder - b.sortOrder);
  return found;
}

/** The products with search, filters and sorting: a table on wide screens, cards on smaller ones. */
export function EcoProductTable({ products }: { products: EcoProduct[] }) {
  // Filters are kept in the address, so they're still there when you come back from the details.
  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => Object.fromEntries(KEYS.map((k) => [k, params.get(k) ?? ""])) as Filters);
  const [problem, setProblem] = useState("");

  const change = (next: Filters) => {
    setFilters(next);
    const qs = new URLSearchParams(KEYS.filter((k) => next[k]).map((k) => [k, next[k]]));
    window.history.replaceState(null, "", qs.size > 0 ? `?${qs}` : window.location.pathname);
  };
  const set = (key: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => change({ ...filters, [key]: e.target.value });

  const shown = select(products, filters);
  const filtered = KEYS.some((k) => k !== "sort" && filters[k]);
  const sortButton = (key: "name" | "price", label: string) => {
    const dir = filters.sort === key ? "ascending" : filters.sort === `${key}-desc` ? "descending" : undefined;
    return (
      <button type="button" className="text-left font-semibold hover:underline" onClick={() => change({ ...filters, sort: dir === "ascending" ? `${key}-desc` : dir ? "" : key })}>
        {label} <span aria-hidden>{dir === "ascending" ? "↑" : dir ? "↓" : "↕"}</span>
      </button>
    );
  };
  const ariaSort = (key: string) => (filters.sort === key ? "ascending" : filters.sort === `${key}-desc` ? "descending" : undefined);

  const menu = (key: keyof Filters, label: string, options: { value: string; label: string }[], all = "All") => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <select className={inputClass} value={filters[key]} onChange={set(key)}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
  const plain = (values: string[]) => unique(values).map((v) => ({ value: v, label: v }));

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 border border-neutral-200 bg-white p-4 md:grid-cols-3 xl:grid-cols-6">
        <label className="col-span-2 block md:col-span-1">
          <span className={labelClass}>Search</span>
          <input type="search" className={inputClass} value={filters.q} onChange={set("q")} placeholder="Product name" maxLength={100} />
        </label>
        {menu("advice", "Advice", [...ADVICE])}
        {menu("category", "Category", plain(products.map((p) => p.category)))}
        {menu("certificate", "Certificate", plain(products.flatMap((p) => certificateList(p.certificates))))}
        {menu("inShop", "In shop", [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }])}
        {menu(
          "sort",
          "Sort by",
          [
            { value: "name", label: "Name A–Z" },
            { value: "name-desc", label: "Name Z–A" },
            { value: "price", label: "Price low–high" },
            { value: "price-desc", label: "Price high–low" },
          ],
          "List order",
        )}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-neutral-600">
        <p role="status">
          {shown.length} of {products.length} products
        </p>
        {filtered && (
          <button type="button" className={smallButtonClass} onClick={() => change({ ...EMPTY, sort: filters.sort })}>
            Clear filters
          </button>
        )}
      </div>
      {problem && (
        <p role="alert" className="mb-3 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {problem}
        </p>
      )}

      {shown.length === 0 ? (
        <p className="border border-neutral-200 bg-white px-4 py-10 text-center text-sm text-neutral-600">No products match these filters.</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto border border-neutral-200 bg-white xl:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 text-xs text-neutral-600">
                <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:align-bottom">
                  <th aria-sort={ariaSort("name")}>{sortButton("name", "Product")}</th>
                  <th>Advice</th>
                  <th aria-sort={ariaSort("price")}>
                    {sortButton("price", "Printful price")}
                    <span className="block font-normal">incl. VAT, excl. shipping</span>
                  </th>
                  <th>Material</th>
                  <th>Certificates</th>
                  <th>Category</th>
                  <th>Sizes</th>
                  <th>In shop</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {shown.map((p) => (
                  <Row key={p.id} product={p} card={false} onProblem={setProblem} />
                ))}
              </tbody>
            </table>
          </div>
          <ul className="grid gap-3 lg:grid-cols-2 xl:hidden">
            {shown.map((p) => (
              <Row key={p.id} product={p} card onProblem={setProblem} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Row({ product: p, card, onProblem }: { product: EcoProduct; card: boolean; onProblem: (text: string) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // Shows the new value at once; React puts the old one back if saving fails.
  const [now, setNow] = useOptimistic(p, (old, change: Partial<EcoProduct>) => ({ ...old, ...change }));

  const save = (change: Partial<EcoProduct>, action: () => Promise<string[]>) =>
    start(async () => {
      setNow(change);
      onProblem("");
      try {
        const problems = await action();
        if (problems.length > 0) onProblem(`${p.name}: ${problems.join(" ")}`);
      } catch (e) {
        // Next.js uses errors to redirect (e.g. to the login page): let those through.
        if (String((e as { digest?: string })?.digest).startsWith("NEXT_")) throw e;
        onProblem(`${p.name}: couldn't save. Check your connection and try again.`);
      }
    });

  // Clicking the row opens the details, except on its links and controls or while selecting text.
  const open = (e: React.MouseEvent) => {
    if ((e.target as Element).closest("a, button, select, input, label") || window.getSelection()?.toString()) return;
    router.push(detailsUrl(p));
  };

  const blocked = isBlocked(p) && !now.inShop;
  const advice = (
    <select
      aria-label={`Advice for ${p.name}`}
      value={now.advice}
      disabled={pending}
      onChange={(e) => {
        const value = e.target.value;
        save({ advice: value }, () => setEcoAdviceAction(p.id, value));
      }}
      className={`border px-1.5 py-1 text-xs font-medium ${ADVICE_COLORS[now.advice] ?? ""}`}
    >
      {ADVICE.map((a) => (
        <option key={a.value} value={a.value} className="bg-white text-black">
          {a.label}
        </option>
      ))}
    </select>
  );
  const inShop = (
    <label className={`flex items-center gap-2 text-xs ${blocked ? "text-neutral-500" : "cursor-pointer"}`}>
      <input
        type="checkbox"
        aria-label={`${p.name} in shop`}
        checked={now.inShop}
        disabled={pending || blocked}
        onChange={(e) => {
          const value = e.target.checked;
          save({ inShop: value }, () => setEcoInShopAction(p.id, value));
        }}
        className="h-4 w-4 accent-black"
      />
      {blocked ? "Verify certificate first" : now.inShop ? "Yes" : "No"}
    </label>
  );
  const name = (
    <a href={p.printfulUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-black underline underline-offset-2">
      {p.name} <span aria-hidden>↗</span>
      <span className="sr-only"> (opens Printful in a new tab)</span>
    </a>
  );
  const details = (
    <Link href={detailsUrl(p)} className="text-xs text-neutral-600 underline underline-offset-4 hover:text-black">
      Details<span className="sr-only"> of {p.name}</span>
    </Link>
  );
  const certificates = certificateText(p);

  if (card)
    return (
      <li onClick={open} className="flex cursor-pointer flex-col gap-3 border border-neutral-200 bg-white p-4 text-sm">
        <div>
          {name}
          <CertificateWarning product={now} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {advice}
          {inShop}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-neutral-800 [&>dt]:text-neutral-500">
          <dt>Printful price</dt>
          <dd>
            {priceText(p.priceEur)} <span className="text-xs text-neutral-600">incl. VAT, excl. shipping, {checkedText(p.priceCheckedOn)}</span>
          </dd>
          <dt>Material</dt>
          <dd>{p.materialEu}</dd>
          <dt>Certificates</dt>
          <dd>{certificates}</dd>
          <dt>Category</dt>
          <dd>{p.category}</dd>
          <dt>Sizes</dt>
          <dd>
            {p.sizes || "–"}
            <SizeReminder sizeStandard={p.sizeStandard} />
          </dd>
        </dl>
        {details}
      </li>
    );

  return (
    <tr onClick={open} className="cursor-pointer align-top hover:bg-neutral-50 [&>td]:px-3 [&>td]:py-3">
      <td className="min-w-44">
        {name}
        <CertificateWarning product={now} />
        <div className="mt-1">{details}</div>
      </td>
      <td>{advice}</td>
      <td>
        {priceText(p.priceEur)}
        <span className="block text-xs text-neutral-600">{checkedText(p.priceCheckedOn)}</span>
      </td>
      <td className="min-w-32">{p.materialEu}</td>
      <td>{certificates}</td>
      <td>{p.category}</td>
      <td className="min-w-24">
        {p.sizes || "–"}
        <SizeReminder sizeStandard={p.sizeStandard} />
      </td>
      <td>{inShop}</td>
    </tr>
  );
}
