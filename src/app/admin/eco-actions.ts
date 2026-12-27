"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EcoError, createEcoProduct, importEcoProducts, isEcoId, saveEcoProduct, setAdvice, setInShop, type ImportResult } from "@/lib/eco-products";

const LIST = "/admin/eco-products";
const MAX_FILE = 900_000; // Next.js accepts at most 1 MB per form

/** Runs a change and returns its problems as text the admin can show. Real failures are logged. */
async function problemsOf(change: () => Promise<unknown>): Promise<string[]> {
  try {
    await change();
    return [];
  } catch (e) {
    if (e instanceof EcoError) return e.problems;
    console.error("Eco products: change failed", e);
    return ["Something went wrong and nothing was saved. Please try again."];
  }
}

// ── In the table ────────────────────────────────────────────

export async function setEcoAdviceAction(id: string, advice: string): Promise<string[]> {
  await requireAdmin();
  const problems = await problemsOf(() => setAdvice(prisma, id, advice));
  revalidatePath(LIST);
  return problems;
}

export async function setEcoInShopAction(id: string, inShop: boolean): Promise<string[]> {
  await requireAdmin();
  const problems = await problemsOf(() => setInShop(prisma, id, inShop));
  revalidatePath(LIST);
  return problems;
}

// ── The form ────────────────────────────────────────────────

/** Turns the form into the same kinds of values as the JSON file; eco-products.ts validates them. */
function formValues(fd: FormData): Record<string, unknown> {
  const text = (key: string) => String(fd.get(key) ?? "").replace(/\r\n?/g, "\n");
  const number = (key: string) => {
    const v = text(key).trim().replace(",", ".");
    return v === "" ? null : Number(v); // not a number becomes NaN, which is refused
  };
  return {
    sortOrder: number("sortOrder"),
    priceEur: number("priceEur"),
    ...Object.fromEntries(
      ["name", "advice", "priceCheckedOn", "materialEu", "certificates", "certificateLabel", "category", "sizes", "sizeStandard", "printfulUrl", "note", "shopifyProductUrl", "internalNotes"].map((k) => [k, text(k)]),
    ),
    ...Object.fromEntries(["euCertificateStated", "certificateVerified", "inShop"].map((k) => [k, fd.get(k) === "on"])),
  };
}

/** Saves a product, or adds one when the form has no id. Returns problems; on success it redirects. */
export async function saveEcoProductAction(fd: FormData): Promise<string[]> {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  let savedId = id;
  const problems = await problemsOf(async () => {
    if (id) await saveEcoProduct(prisma, id, formValues(fd));
    else savedId = await createEcoProduct(prisma, formValues(fd));
  });
  if (problems.length > 0) return problems;
  revalidatePath(LIST);
  redirect(`${LIST}/${encodeURIComponent(savedId)}?${id ? "saved" : "added"}=1`);
}

export async function deleteEcoProductAction(fd: FormData) {
  await requireAdmin();
  const id = fd.get("id");
  if (isEcoId(id)) await prisma.ecoProduct.deleteMany({ where: { id } });
  revalidatePath(LIST);
  redirect(`${LIST}?deleted=1`);
}

// ── Import ──────────────────────────────────────────────────

export type ImportState = { problems: string[]; result?: ImportResult };

export async function importEcoProductsAction(_prev: ImportState, fd: FormData): Promise<ImportState> {
  await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { problems: ["Choose the JSON file first."] };
  if (file.size > MAX_FILE) return { problems: ["This file is too large (at most 900 KB)."] };
  let json: unknown;
  try {
    json = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
  } catch {
    return { problems: ["This isn't a valid JSON file."] };
  }
  let result: ImportResult | undefined;
  const problems = await problemsOf(async () => {
    result = await importEcoProducts(prisma, json);
  });
  revalidatePath(LIST);
  return { problems, result };
}
