"use client";

import { useEffect } from "react";
import { smallButtonClass } from "@/components/admin/styles";

export default function EcoProductsError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="border border-red-300 bg-red-50 p-6 text-sm text-red-800">
      <p className="mb-3 font-medium">The eco products couldn&apos;t be loaded.</p>
      <button type="button" onClick={() => retry()} className={smallButtonClass}>
        Try again
      </button>
    </div>
  );
}
