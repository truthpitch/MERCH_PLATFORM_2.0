"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addToCartAction } from "@/app/(shop)/cart/actions";
import { Price } from "./Price";
import { useVariantChoice } from "./product/VariantChoice";
import { VariantOptions } from "./product/VariantOptions";

/** Opens the "Size guide" fold lower on the page and scrolls to it. */
function openSizeGuide(e: React.MouseEvent) {
  const guide = document.getElementById("size-guide");
  if (!(guide instanceof HTMLDetailsElement)) return;
  e.preventDefault();
  guide.open = true;
  guide.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Price, colour and size buttons, and Add to cart. Needs a VariantChoiceProvider around it. */
export function AddToCart({
  hasSizeGuide = false,
  pausedMessage = null,
}: {
  hasSizeGuide?: boolean;
  /** Set while ordering is paused (admin → Dashboard): the button is switched off and this explains why. */
  pausedMessage?: string | null;
}) {
  const { variants, variant } = useVariantChoice();
  const [status, setStatus] = useState<"idle" | "added" | "error" | "paused">("idle");
  const [pending, startTransition] = useTransition();

  const hasOptions = variants.length > 1 || (variants[0] && variants[0].title !== "Default Title");

  if (!variant) return null;

  function add() {
    if (!variant) return;
    setStatus("idle");
    startTransition(async () => {
      const res = await addToCartAction(variant.id, 1);
      setStatus(res.ok ? "added" : res.paused ? "paused" : "error");
    });
  }

  return (
    <div className="space-y-5">
      <p>
        <Price price={variant.price} compareAtPrice={variant.compareAtPrice} size="lg" />
      </p>

      {hasOptions && (
        <VariantOptions
          onChoose={() => setStatus("idle")}
          aside={
            hasSizeGuide && (
              <a
                href="#size-guide"
                onClick={openSizeGuide}
                className="text-xs text-neutral-700 underline underline-offset-2 hover:text-black"
              >
                Size guide
              </a>
            )
          }
        />
      )}

      <button
        type="button"
        onClick={add}
        disabled={pending || !variant.availableForSale || Boolean(pausedMessage)}
        className="w-full bg-black px-6 py-4 text-sm font-medium uppercase tracking-wider text-white transition-colors hover:bg-neutral-800 disabled:bg-neutral-400"
      >
        {pausedMessage ? "Ordering paused" : !variant.availableForSale ? "Sold out" : pending ? "Adding…" : "Add to cart"}
      </button>

      {(pausedMessage || status === "paused") && (
        <p role="status" className="border border-neutral-300 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
          {pausedMessage ?? "Ordering is paused for a short while. Please try again later."}
        </p>
      )}

      {status === "added" && (
        <p className="text-sm text-neutral-700">
          Added to your cart.{" "}
          <Link href="/cart" className="underline underline-offset-4 hover:text-black">
            View cart &amp; checkout
          </Link>
        </p>
      )}
      {status === "error" && <p className="text-sm text-neutral-700">Something went wrong. Please try again.</p>}
    </div>
  );
}
