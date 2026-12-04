"use client";

import { useEffect } from "react";

// Looks at each product photo once (its corners) and fine-tunes how it blends into the page:
// - transparent corners → the photo is already transparent: show it as it is;
// - a flat light background (white, or Printful's light grey/beige) → keep the blend and brighten
//   the photo just enough that this background becomes white, so it disappears into the page;
// - anything else (a real scene, a dark background) → show it as it is, without blending.
// If a photo can't be read (e.g. the image host doesn't allow it), nothing changes.

const SAMPLE_W = 40;
const SAMPLE_H = 50;
const MAX_LIFT = 1.2; // never brighten more than 20%

function tune(img: HTMLImageElement) {
  if (img.dataset.tuned) return;
  img.dataset.tuned = "1";
  const src = img.currentSrc || img.src;
  if (!src) return;

  const probe = new Image();
  probe.crossOrigin = "anonymous";
  probe.decoding = "async";
  probe.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = SAMPLE_W;
      canvas.height = SAMPLE_H;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(probe, 0, 0, SAMPLE_W, SAMPLE_H);
      // 3×3 pixel patches in the four corners.
      const corners = [
        [0, 0],
        [SAMPLE_W - 3, 0],
        [0, SAMPLE_H - 3],
        [SAMPLE_W - 3, SAMPLE_H - 3],
      ].map(([x, y]) => ctx.getImageData(x, y, 3, 3).data);
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      let minA = 255;
      const per: number[][] = [];
      for (const d of corners) {
        let cr = 0;
        let cg = 0;
        let cb = 0;
        for (let i = 0; i < d.length; i += 4) {
          cr += d[i];
          cg += d[i + 1];
          cb += d[i + 2];
          minA = Math.min(minA, d[i + 3]);
        }
        const k = d.length / 4;
        per.push([cr / k, cg / k, cb / k]);
        r += cr;
        g += cg;
        b += cb;
        n += k;
      }

      if (minA < 250) {
        // Transparent photo: it sits on the page as it is.
        img.removeAttribute("data-solid");
        return;
      }
      const avg = [r / n, g / n, b / n];
      const flat = per.every((c) => c.every((v, i) => Math.abs(v - avg[i]) < 10));
      const light = avg.every((v) => v >= 200);
      if (!flat || !light) {
        // A real scene or a dark background: blending would look wrong.
        img.removeAttribute("data-solid");
        return;
      }
      img.setAttribute("data-solid", "");
      const lift = Math.min(MAX_LIFT, 255 / Math.max(1, Math.min(...avg)));
      if (lift > 1.005) img.style.setProperty("--photo-lift", lift.toFixed(3));
    } catch {
      // The image host doesn't allow reading the photo: keep the default behaviour.
    }
  };
  probe.src = src;
}

/** Fine-tunes every product photo on the page, also ones added later (filters, "load more", navigation). */
export function ProductPhotoTuner() {
  useEffect(() => {
    const scan = () => {
      document.querySelectorAll<HTMLImageElement>("img.product-photo:not([data-tuned])").forEach(tune);
    };
    scan();
    const observer = new MutationObserver(() => scan());
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
