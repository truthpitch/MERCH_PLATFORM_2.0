"use server";

import { revalidatePath } from "next/cache";
import { isValidItem, setFavorite } from "@/lib/favorites";

/** Hearts a product, "handle:colour" or "handle" (on = true), or removes it. Returns the visitor's new list of favorites. */
export async function toggleFavoriteAction(item: string, on: boolean): Promise<string[] | null> {
  if (!isValidItem(item)) return null;
  const list = await setFavorite(item, Boolean(on));
  revalidatePath("/favorites");
  return list;
}
