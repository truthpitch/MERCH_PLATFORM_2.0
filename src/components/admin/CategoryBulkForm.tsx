"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { colorLabel } from "@/lib/colors";
import { colorFromPhoto } from "@/lib/photo-color";

// Wraps the product table on Admin → Products. Every category menu and colour box is part of one
// form, so "Save all" stores every changed product at once; each row's own Save button still saves
// just that product. Changes are highlighted and counted, and leaving the page with unsaved changes
// asks first. "Suggest colours from photos" ticks a colour for products that have none yet.

type Control = HTMLSelectElement | HTMLInputElement;

const controls = (form: HTMLFormElement) => [...form.querySelectorAll<Control>('select[data-category], input[name^="color:"]')];

function isChanged(c: Control): boolean {
  if (c instanceof HTMLInputElement) return c.checked !== c.defaultChecked;
  const original = [...c.options].find((o) => o.defaultSelected)?.value ?? c.options[0]?.value ?? "";
  return c.value !== original;
}

/** Handles of the products with unsaved changes (controls are named "category:<handle>" or "color:<handle>"). */
const changedProducts = (form: HTMLFormElement) => new Set(controls(form).filter(isChanged).map((c) => c.name.slice(c.name.indexOf(":") + 1)));

function setSuggestion(picker: Element, message: string) {
  const note = picker.querySelector<HTMLElement>("[data-suggestion]");
  if (!note) return;
  note.textContent = message;
  note.hidden = !message;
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
  const [missing, setMissing] = useState(0);
  const [suggesting, setSuggesting] = useState(false);
  const submitting = useRef(false);

  function refresh() {
    const form = ref.current;
    if (!form) return;
    controls(form).forEach((c) => c.toggleAttribute("data-changed", isChanged(c)));
    form.querySelectorAll<HTMLElement>("[data-color-picker]").forEach((picker) => {
      const label = picker.querySelector<HTMLElement>("[data-ticked]");
      const ticked = [...picker.querySelectorAll<HTMLInputElement>("input:checked")].map((c) => colorLabel(c.value));
      if (label) label.textContent = ticked.join(", ") || (label.dataset.automatic ?? "");
    });
    setCount(changedProducts(form).size);
    setMissing(withoutColor(form).length);
  }

  /** Pickers of products without any colour, saved, automatic or just ticked. */
  function withoutColor(form: HTMLFormElement) {
    return [...form.querySelectorAll<HTMLElement>("[data-color-picker][data-needs-color]")].filter((p) => !p.querySelector("input:checked"));
  }

  async function suggest() {
    if (!ref.current) return;
    setSuggesting(true);
    await Promise.all(
      withoutColor(ref.current).map(async (picker) => {
        const slug = picker.dataset.photo ? await colorFromPhoto(picker.dataset.photo) : null;
        // The admin may have ticked one while the photo was loading.
        if (picker.querySelector("input:checked")) return;
        const box = slug ? picker.querySelector<HTMLInputElement>(`input[value="${slug}"]`) : null;
        if (box) box.checked = true;
        setSuggestion(picker, box && slug ? `Suggested from the photo: ${colorLabel(slug)}. Check it, then save.` : "The photo couldn't be read: tick a colour yourself.");
      }),
    );
    setSuggesting(false);
    refresh();
  }

  // Also after saving, when the page comes back with new products data.
  useEffect(refresh, [children]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!submitting.current && ref.current && changedProducts(ref.current).size > 0) e.preventDefault();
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
          const others = [...changedProducts(ref.current)].filter((h) => h !== handle).length;
          if (
            others > 0 &&
            !window.confirm(`This saves only this product. Unsaved changes to ${others} other ${others === 1 ? "product" : "products"} will be lost.\n\nUse "Save all" to keep everything. Continue anyway?`)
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
          {count === 0 ? "Change colours and categories below, then save them one by one or all at once." : `${count} ${count === 1 ? "product" : "products"} with unsaved changes.`}
        </p>
        {missing > 0 && (
          <button
            type="button"
            onClick={suggest}
            disabled={suggesting}
            className="border border-black bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-100 disabled:opacity-50"
          >
            {suggesting ? "Looking at the photos…" : `Suggest colours from photos (${missing})`}
          </button>
        )}
        {count > 0 && (
          <button
            type="button"
            onClick={() => {
              ref.current?.reset();
              ref.current?.querySelectorAll("[data-color-picker]").forEach((p) => setSuggestion(p, ""));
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
