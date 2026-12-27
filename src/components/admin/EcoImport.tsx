"use client";

import { useActionState } from "react";
import { importEcoProductsAction } from "@/app/admin/eco-actions";
import { SubmitButton } from "./ui";

/** Upload form for printful-eco-products.json. */
export function EcoImport() {
  const [state, action] = useActionState(importEcoProductsAction, { problems: [] });
  const r = state.result;
  return (
    <form action={action} className="flex flex-col gap-3 text-sm">
      <p className="text-neutral-600">
        Upload <code>printful-eco-products.json</code>. You can do this again at any time: nothing is added twice, and advice, in shop, certificate verified,
        the Shopify link, internal notes and details you changed by hand stay as they are.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input type="file" name="file" accept=".json,application/json" required aria-label="JSON file" className="max-w-full" />
        <SubmitButton variant="secondary">Import</SubmitButton>
      </div>
      {state.problems.length > 0 && (
        <div role="alert" className="border border-red-300 bg-red-50 px-4 py-3 text-red-800">
          <p className="font-medium">Nothing was imported:</p>
          <ul className="list-inside list-disc break-words">
            {state.problems.slice(0, 10).map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
          {state.problems.length > 10 && <p>And {state.problems.length - 10} more.</p>}
        </div>
      )}
      {r && (
        <p role="status" className="border border-neutral-300 bg-neutral-100 px-4 py-3 text-neutral-800">
          {r.total} products in the file: {r.added} added, {r.updated} updated, {r.unchanged} unchanged.
        </p>
      )}
      {r && r.conflicts.length > 0 && (
        <p role="alert" className="border border-orange-300 bg-orange-50 px-4 py-3 text-orange-900">
          ⚠ In shop, but the EU certificate isn&apos;t stated or verified: {r.conflicts.join("; ")}
        </p>
      )}
    </form>
  );
}
