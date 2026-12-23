// Favorites ("hearts").
//  • Signed-in customers: saved in the database, so they follow the account to any device.
//  • Guests: saved in a cookie on this device. When a guest signs in or registers,
//    those favorites are moved into the account.
//
// A favorite is a product in one colour, written as "handle:colour" ("handle" alone when the product
// has no colours). Older favorites have no colour: they count as the colour of the product's main photo.
import { cookies } from "next/headers";
import { getProducts } from "./catalog";
import { getCustomerId } from "./customers";
import { prisma } from "./db";
import { favoriteItem, resolveColor, splitItem } from "./product-colors";
import type { Product } from "./types";

const GUEST_COOKIE = "tp_favorites";
const MAX_GUEST = 60;
const MAX_COOKIE = 3800; // browsers refuse cookies over 4 KB
const HANDLE_RE = /^[a-z0-9][a-z0-9-]{0,99}$/i;
const ITEM_RE = /^[a-z0-9][a-z0-9-]{0,99}(:[a-z0-9-]{1,60})?$/i;

export const isValidHandle = (h: unknown): h is string => typeof h === "string" && HANDLE_RE.test(h);
export const isValidItem = (i: unknown): i is string => typeof i === "string" && ITEM_RE.test(i);

async function readGuest(): Promise<string[]> {
  const raw = (await cookies()).get(GUEST_COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidItem).slice(0, MAX_GUEST) : [];
  } catch {
    return [];
  }
}

/** Saves the guest's list and returns what was kept: the oldest ones go when it gets too long. */
async function writeGuest(items: string[]): Promise<string[]> {
  const jar = await cookies();
  const kept = items.slice(0, MAX_GUEST);
  while (encodeURIComponent(JSON.stringify(kept)).length > MAX_COOKIE) kept.pop();
  if (kept.length === 0) jar.delete(GUEST_COOKIE);
  else
    jar.set(GUEST_COOKIE, JSON.stringify(kept), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  return kept;
}

/**
 * All products that currently exist in the shop, by handle, or null when the product list
 * can't be loaded right now (then nothing is removed, so a hiccup never wipes favorites).
 */
async function shopProducts(): Promise<Map<string, Product> | null> {
  try {
    const products = await getProducts();
    return products.length > 0 ? new Map(products.map((p) => [p.handle, p])) : null;
  } catch {
    return null;
  }
}

/** The favorite with a colour the product really has, or null when the product is gone. */
function normalize(item: string, shop: Map<string, Product> | null): string | null {
  if (!shop) return item;
  const { handle, color } = splitItem(item);
  const product = shop.get(handle);
  return product ? favoriteItem(handle, resolveColor(product, color)) : null;
}

/** Normalized, without products that are gone and without doubles. */
const clean = (items: string[], shop: Map<string, Product> | null) => [...new Set(items.flatMap((i) => normalize(i, shop) ?? []))];

/** True when `item` is what's meant by `target`; a target without a colour means every colour. */
const matches = (item: string, target: string) => item === target || (!splitItem(target).color && splitItem(item).handle === target);

/**
 * The visitor's favorites, newest first. Products that no longer exist in the shop are left out
 * (and removed from the account; a guest's cookie is cleaned up the next time they tap a heart).
 */
export async function getFavorites(): Promise<string[]> {
  const customerId = await getCustomerId();
  if (!customerId) {
    const guest = await readGuest();
    return guest.length > 0 ? clean(guest, await shopProducts()) : guest;
  }
  const rows = await prisma.favorite.findMany({ where: { customerId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  if (rows.length === 0) return [];
  const shop = await shopProducts();
  const gone = shop ? rows.filter((r) => !shop.has(r.handle)).map((r) => r.id) : [];
  if (gone.length > 0) await prisma.favorite.deleteMany({ where: { customerId, id: { in: gone } } }).catch(() => {});
  return clean(
    rows.map((r) => favoriteItem(r.handle, r.color)),
    shop,
  );
}

/** Adds a favorite, or removes it (without a colour: every colour of the product). Returns the new list. */
export async function setFavorite(target: string, on: boolean): Promise<string[]> {
  const [customerId, shop] = await Promise.all([getCustomerId(), shopProducts()]);
  const item = normalize(target, shop);
  // Only products that exist in the shop can be hearted.
  if (on && !item) return getFavorites();

  if (customerId) {
    if (on && item) {
      if (!(await getFavorites()).includes(item)) {
        const row = { customerId, ...splitItem(item) };
        await prisma.favorite.upsert({ where: { customerId_handle_color: row }, update: {}, create: row });
      }
    } else {
      const rows = await prisma.favorite.findMany({ where: { customerId, handle: splitItem(target).handle } });
      const ids = rows.filter((r) => matches(normalize(favoriteItem(r.handle, r.color), shop) ?? r.handle, target)).map((r) => r.id);
      await prisma.favorite.deleteMany({ where: { customerId, id: { in: ids } } });
    }
    return getFavorites();
  }

  const list = clean(await readGuest(), shop);
  return writeGuest(on && item ? [item, ...list.filter((i) => i !== item)] : list.filter((i) => !matches(i, target)));
}

/** After signing in: move this device's guest favorites into the account. */
export async function mergeGuestFavorites(customerId: number): Promise<void> {
  const shop = await shopProducts();
  const guest = clean(await readGuest(), shop);
  if (guest.length > 0) {
    const rows = await prisma.favorite.findMany({ where: { customerId } });
    const existing = new Set(clean(rows.map((r) => favoriteItem(r.handle, r.color)), shop));
    for (const item of guest.filter((i) => !existing.has(i)).reverse()) {
      await prisma.favorite.create({ data: { customerId, ...splitItem(item) } });
    }
  }
  await writeGuest([]);
}
