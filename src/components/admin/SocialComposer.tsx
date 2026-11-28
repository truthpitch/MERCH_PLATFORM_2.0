"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveSocialPostAction, type ComposeState } from "@/app/admin/social-actions";
import { CAPTION_LIMIT, MAX_IMAGES, MAX_IMAGES_ANY, NEEDS_IMAGE, PLATFORM_LABEL, type Platform } from "@/lib/social/types";
import { MediaPicker, type PickerFolder, type PickerImage } from "./MediaPicker";
import { inputClass, labelClass, smallButtonClass } from "./styles";
import { PlatformIcon } from "@/components/SocialIcons";

export type ComposerAccount = { id: number; platform: Platform; username: string; state: "connected" | "expiring" | "expired" };
export type ComposerProduct = { handle: string; title: string; images: string[]; url: string };
export type ComposerInitial = {
  id: number;
  caption: string;
  imageUrls: string[];
  productHandle: string | null;
  accountIds: number[];
  scheduledLocal: string;
};

// A .jpg file, or a Shopify image that is converted to JPEG (?format=jpg).
const isJpeg = (url: string) => /\.jpe?g$/i.test(url.split("?")[0]) || /[?&]format=p?jpg\b/i.test(url);

const iconButton =
  "flex h-6 w-6 items-center justify-center bg-white/90 text-xs text-black hover:bg-white disabled:opacity-30 border border-neutral-300";

/**
 * Write a post for Instagram and/or Threads, then post it now or schedule it.
 * One photo is a normal post; two or more become a carousel people swipe through.
 */
export function SocialComposer({
  accounts,
  products,
  media,
  folders,
  initial,
}: {
  accounts: ComposerAccount[];
  products: ComposerProduct[];
  media: PickerImage[];
  folders: PickerFolder[];
  initial?: ComposerInitial;
}) {
  const [state, action, pending] = useActionState<ComposeState, FormData>(saveSocialPostAction, {});
  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [images, setImages] = useState<string[]>(initial?.imageUrls ?? []);
  const [product, setProduct] = useState(initial?.productHandle ?? "");
  const [checked, setChecked] = useState<Set<number>>(
    () =>
      new Set(
        initial?.accountIds ??
          accounts.filter((a) => a.state !== "expired" && (!NEEDS_IMAGE[a.platform] || (initial?.imageUrls.length ?? 0) > 0)).map((a) => a.id),
      ),
  );
  const [when, setWhen] = useState<"now" | "schedule">(initial ? "schedule" : "now");
  const [note, setNote] = useState("");

  const platformsUsed = new Set(accounts.filter((a) => checked.has(a.id)).map((a) => a.platform));
  // The fewest photos any ticked platform allows (Instagram 10, Threads 20).
  const photoLimit = platformsUsed.size ? Math.min(...[...platformsUsed].map((p) => MAX_IMAGES[p])) : MAX_IMAGES_ANY;
  const blocked = (a: ComposerAccount) =>
    a.state === "expired" || (NEEDS_IMAGE[a.platform] && images.length === 0) || images.length > MAX_IMAGES[a.platform];
  const toggle = (id: number, on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  /** Unticks platforms that can't take the new photo list (none for Instagram, too many). */
  function setPhotos(next: string[]) {
    setImages(next);
    setChecked(
      (prev) =>
        new Set(
          [...prev].filter((id) => {
            const a = accounts.find((x) => x.id === id);
            return a && !(NEEDS_IMAGE[a.platform] && next.length === 0) && next.length <= MAX_IMAGES[a.platform];
          }),
        ),
    );
  }

  /** Adds photos picked in one go (in the order they were clicked), skipping doubles and anything over the limit. */
  function addPhotos(urls: string[]) {
    const fresh = urls.filter((u, i) => !images.includes(u) && urls.indexOf(u) === i);
    const room = photoLimit - images.length;
    setNote(fresh.length > room ? `Only ${room} more ${room === 1 ? "photo fits" : "photos fit"}; the rest were left out.` : "");
    setImages([...images, ...fresh.slice(0, Math.max(0, room))]);
  }

  function movePhoto(from: number, to: number) {
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setImages(next);
  }

  function pickProduct(handle: string) {
    setProduct(handle);
    const p = products.find((x) => x.handle === handle);
    if (!p) return;
    const hasContent = caption.trim() || images.length > 0;
    if (hasContent && !window.confirm("Replace the caption and photos with this product's title, link and photos?")) return;
    setCaption(`${p.title}\n\nShop it: ${p.url}`);
    setNote(p.images.length > photoLimit ? `This product has ${p.images.length} photos; the first ${photoLimit} were added.` : "");
    setImages(p.images.slice(0, photoLimit));
  }

  if (accounts.length === 0) {
    return (
      <p className="text-sm text-neutral-600">
        No accounts connected yet.{" "}
        <Link href="/admin/social/accounts" className="font-medium text-black underline underline-offset-4">
          Connect Instagram or Threads
        </Link>{" "}
        first.
      </p>
    );
  }

  const sendable = [...checked].some((id) => {
    const a = accounts.find((x) => x.id === id);
    return a && !blocked(a);
  });
  const nonJpeg = images.filter((u) => !isJpeg(u)).length;

  return (
    <form action={action} className="grid gap-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      {images.map((url) => (
        <input key={url} type="hidden" name="imageUrl" value={url} />
      ))}

      {/* Product */}
      <div>
        <label htmlFor="social-product" className={labelClass}>
          Start from a product <span className="normal-case tracking-normal text-neutral-400">(optional)</span>
        </label>
        <select id="social-product" name="productHandle" value={product} onChange={(e) => pickProduct(e.target.value)} className={inputClass}>
          <option value="">No product</option>
          {products.map((p) => (
            <option key={p.handle} value={p.handle}>
              {p.title}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-neutral-500">Fills in the caption with the product name and link, and adds all the product&apos;s photos.</p>
      </div>

      {/* Caption */}
      <div>
        <label htmlFor="social-caption" className={labelClass}>
          Caption
        </label>
        <textarea id="social-caption" name="caption" rows={7} value={caption} onChange={(e) => setCaption(e.target.value)} className={inputClass} />
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {(["INSTAGRAM", "THREADS"] as Platform[]).map((p) => {
            const over = caption.length > CAPTION_LIMIT[p];
            return (
              <span key={p} className={over ? "font-semibold text-red-700" : platformsUsed.has(p) ? "text-neutral-700" : "text-neutral-400"}>
                {PLATFORM_LABEL[p]}: {caption.length} / {CAPTION_LIMIT[p]}
                {over && " (too long)"}
              </span>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-neutral-500">
          Note: links in Instagram captions are <strong className="font-medium text-neutral-700">not clickable</strong>. On Threads they are.
        </p>
      </div>

      {/* Photos */}
      <div>
        <span className={labelClass}>
          Photos{" "}
          <span className="normal-case tracking-normal text-neutral-400">
            ({images.length} / {photoLimit}; required for Instagram)
          </span>
        </span>
        {images.length > 0 && (
          <ol className="mb-3 flex flex-wrap gap-3" aria-label="Photos in posting order">
            {images.map((url, i) => (
              <li key={url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Photo ${i + 1}`} className="h-28 w-28 border border-neutral-200 bg-neutral-100 object-cover" />
                <span className="absolute left-1 top-1 bg-black px-1.5 text-[11px] font-semibold text-white">{i + 1}</span>
                <span className="absolute right-1 top-1">
                  <button type="button" onClick={() => setPhotos(images.filter((_, j) => j !== i))} className={iconButton} aria-label={`Remove photo ${i + 1}`}>
                    ✕
                  </button>
                </span>
                {images.length > 1 && (
                  <span className="absolute bottom-1 left-1 flex gap-1">
                    <button type="button" onClick={() => movePhoto(i, i - 1)} disabled={i === 0} className={iconButton} aria-label={`Move photo ${i + 1} earlier`}>
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => movePhoto(i, i + 1)}
                      disabled={i === images.length - 1}
                      className={iconButton}
                      aria-label={`Move photo ${i + 1} later`}
                    >
                      →
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          {images.length < photoLimit && (
            <MediaPicker
              images={media}
              folders={folders}
              defaultFolder="social"
              onSelectMany={(picked) => addPhotos(picked.map((p) => p.url))}
              maxSelect={photoLimit - images.length}
              alreadyChosen={images}
              label={images.length ? "Add photos" : "Choose photos"}
              sizeHint={
                <>
                  Best for posts: <strong className="font-medium text-black">JPEG</strong>, square{" "}
                  <strong className="font-medium text-black">1080 × 1080 px</strong> or portrait{" "}
                  <strong className="font-medium text-black">1080 × 1350 px</strong> (4:5), under 8 MB.
                </>
              }
            />
          )}
          {images.length > 1 && (
            <button type="button" onClick={() => setPhotos([])} className={smallButtonClass}>
              Remove all
            </button>
          )}
        </div>
        {note && (
          <p role="status" className="mt-2 text-xs font-medium text-black">
            {note}
          </p>
        )}
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-neutral-500">
          <li>
            One photo is a normal post; <strong className="font-medium text-neutral-700">two or more become a carousel</strong> people swipe through, in
            this order. Instagram allows up to {MAX_IMAGES.INSTAGRAM} photos, Threads up to {MAX_IMAGES.THREADS}.
          </li>
          {images.length > 1 && platformsUsed.has("INSTAGRAM") && (
            <li>Instagram crops every photo in a carousel to the shape of the first one (e.g. square or 4:5), so use photos of the same shape.</li>
          )}
          <li>
            Use <strong className="font-medium text-neutral-700">JPEG</strong> photos (Instagram only accepts JPEG). Meta downloads them from your live
            website, so posting only works from truthpitch.com.
          </li>
        </ul>
        {nonJpeg > 0 && (
          <p className="mt-1 text-xs font-medium text-black">
            {nonJpeg === 1 ? "One photo doesn't" : `${nonJpeg} photos don't`} look like a JPEG. Instagram may refuse {nonJpeg === 1 ? "it" : "them"}.
          </p>
        )}
      </div>

      {/* Accounts */}
      <fieldset>
        <legend className={labelClass}>Post to</legend>
        <div className="flex flex-wrap gap-3">
          {accounts.map((a) => {
            const off = blocked(a);
            return (
              <label
                key={a.id}
                className={`flex items-center gap-2 border px-3 py-2 text-sm ${off ? "cursor-not-allowed border-neutral-200 text-neutral-400" : "cursor-pointer border-neutral-300 text-black hover:border-black"}`}
              >
                <input
                  type="checkbox"
                  name="account"
                  value={a.id}
                  checked={checked.has(a.id) && !off}
                  disabled={off}
                  onChange={(e) => toggle(a.id, e.target.checked)}
                  className="accent-black"
                />
                <PlatformIcon platform={a.platform} className="h-4 w-4" />
                <span className="font-medium">{PLATFORM_LABEL[a.platform]}</span>
                <span className="text-neutral-500">@{a.username}</span>
                {a.state === "expired" && <span className="text-xs">(reconnect first)</span>}
                {a.state !== "expired" && NEEDS_IMAGE[a.platform] && images.length === 0 && <span className="text-xs">(add a photo first)</span>}
                {a.state !== "expired" && images.length > MAX_IMAGES[a.platform] && <span className="text-xs">(max {MAX_IMAGES[a.platform]} photos)</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* When */}
      <fieldset>
        <legend className={labelClass}>When</legend>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="when" value="now" checked={when === "now"} onChange={() => setWhen("now")} className="accent-black" />
            Post now
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="when" value="schedule" checked={when === "schedule"} onChange={() => setWhen("schedule")} className="accent-black" />
            Schedule
          </label>
          {when === "schedule" && (
            <span className="flex items-center gap-2">
              <input
                type="datetime-local"
                name="scheduledLocal"
                defaultValue={initial?.scheduledLocal}
                required
                aria-label="Date and time (Amsterdam time)"
                className={`${inputClass} w-auto`}
              />
              <span className="text-xs text-neutral-500">Amsterdam time</span>
            </span>
          )}
        </div>
      </fieldset>

      {state.error && (
        <p role="alert" className="border border-black bg-neutral-100 px-4 py-3 text-sm text-black">
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending || !sendable} className="bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:bg-neutral-400">
          {pending ? (when === "now" ? "Posting…" : "Saving…") : when === "now" ? "Post now" : initial ? "Save changes" : "Schedule"}
        </button>
        {initial && (
          <Link href="/admin/social" className="text-sm text-neutral-600 underline underline-offset-4 hover:text-black">
            Cancel
          </Link>
        )}
        {!sendable && <span className="text-xs text-neutral-500">Tick at least one account.</span>}
      </div>
    </form>
  );
}
