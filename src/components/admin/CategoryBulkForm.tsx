"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

// Wraps the product table on Admin → Products. Every category menu is part of one form, so
// "Save all" stores every changed category at once; each row's own Save button still saves
// just that product. Changed menus are highlighted and counted, and leaving the page with
// unsaved changes asks first.

function changedSelects(form: HTMLFormElement): HTMLSelectElement[] {
  return [...form.querySelectorAll<HTMLSelectElement>("select[data-category]")].filter((s) => {
    const original = [...s.options].find((o) => o.defaultSelected)?.value ?? s.options[0]?.value ?? "";
    return s.value !== original;
  });
}

function SaveAllButton({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || count === 0}
      className="bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-300"
    >
      {pending ? "Saving…" : count > 0 ? `Save all (${count})` : "Save all"}
    </button>
  );
}

export function CategoryBulkForm({ action, children }: { action: (formData: FormData) => Promise<void>; children: React.ReactNode }) {
  const ref = useRef<HTMLFormElement>(null);
  const [count, setCount] = useState(0);
  const submitting = useRef(false);

  function refresh() {
    const form = ref.current;
    if (!form) return;
    const changed = new Set(changedSelects(form));
    form.querySelectorAll<HTMLSelectElement>("select[data-category]").forEach((s) => {
      if (changed.has(s)) s.setAttribute("data-changed", "");
      else s.removeAttribute("data-changed");
    });
    setCount(changed.size);
  }

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!submitting.current && ref.current && changedSelects(ref.current).length > 0) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  return (
    <form
      ref={ref}
      action={action}
      onChange={refresh}
      onSubmit={(e) => {
        // A row's own Save button only saves that product: warn if other rows were changed too.
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const handle = submitter?.dataset.handle ?? null;
        if (handle && ref.current) {
          const others = changedSelects(ref.current).filter((s) => s.name !== `category:${handle}`).length;
          if (
            others > 0 &&
            !window.confirm(`This saves only this product. ${others} other unsaved ${others === 1 ? "change" : "changes"} will be lost.\n\nUse "Save all" to keep everything. Continue anyway?`)
          ) {
            e.preventDefault();
            return;
          }
        }
        submitting.current = true;
      }}
    >
      <div className="sticky top-[57px] z-20 mb-3 flex flex-wrap items-center justify-end gap-3 bg-neutral-50/95 py-2 backdrop-blur">
        <p className="text-sm text-neutral-600" aria-live="polite">
          {count === 0 ? "Change categories below, then save them one by one or all at once." : `${count} unsaved ${count === 1 ? "change" : "changes"}.`}
        </p>
        {count > 0 && (
          <button
            type="button"
            onClick={() => {
              ref.current?.reset();
              setTimeout(refresh, 0);
            }}
            className="text-sm underline underline-offset-4 hover:text-black"
          >
            Undo changes
          </button>
        )}
        <SaveAllButton count={count} />
      </div>
      {children}
    </form>
  );
}
