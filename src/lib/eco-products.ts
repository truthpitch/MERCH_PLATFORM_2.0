// Eco products (admin → Eco products): fields, validation, the certificate rule and the import.
//
// Internal data: only import the database functions from admin pages, admin actions, the import script
// and the tests. They take the database as an argument, so the script and tests can use them too.
import type { EcoProduct, PrismaClient } from "@prisma/client";

export const ADVICE = [
  { value: "start", label: "Start" },
  { value: "later", label: "Later" },
  { value: "verify_first", label: "Verify first" },
] as const;
export type Advice = (typeof ADVICE)[number]["value"];
export const isAdvice = (v: unknown): v is Advice => ADVICE.some((a) => a.value === v);

/** The fields of the JSON file, except `id`, with the names shown in the admin. */
export const IMPORT_FIELDS = {
  sortOrder: "List order",
  name: "Name",
  advice: "Advice",
  priceEur: "Printful price",
  priceCheckedOn: "Price checked on",
  materialEu: "Material (EU production)",
  certificates: "Certificates",
  certificateLabel: "Certificate label",
  category: "Category",
  sizes: "Sizes",
  sizeStandard: "Size standard",
  euCertificateStated: "EU certificate stated",
  printfulUrl: "Printful link",
  note: "Note",
} as const;
export type ImportField = keyof typeof IMPORT_FIELDS;
const FIELD_NAMES = Object.keys(IMPORT_FIELDS) as ImportField[];

export type Facts = Pick<EcoProduct, ImportField>;
/** The fields that belong to the owner: an import never changes them. */
export type OwnFields = Pick<EcoProduct, "inShop" | "certificateVerified" | "shopifyProductUrl" | "internalNotes">;

export class EcoError extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(problems.join(" "));
    this.problems = problems;
  }
}

const ID_RE = /^[a-z0-9][a-z0-9._-]{0,99}$/i;
export const isEcoId = (v: unknown): v is string => typeof v === "string" && ID_RE.test(v);

export const BLOCKED_MESSAGE = "Printful states this certificate only for US production. Verify the EU certificate before setting this product to in shop.";

/** The rule: without a certificate for EU production, stated by Printful or verified, it can't be in shop. */
export const isBlocked = (p: { euCertificateStated: boolean; certificateVerified: boolean }) => !p.euCertificateStated && !p.certificateVerified;

export function certificateList(stored: string): string[] {
  try {
    const list = JSON.parse(stored);
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

/** The certificates as shown: the label with its remarks, otherwise the list. */
export const certificateText = (p: { certificates: string; certificateLabel: string | null }) => p.certificateLabel || certificateList(p.certificates).join(", ") || "–";

// ── Validation ──────────────────────────────────────────────

const isHttps = (v: string) => {
  if (!v.startsWith("https://") || /\s/.test(v)) return false;
  try {
    const url = new URL(v);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password;
  } catch {
    return false;
  }
};

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

/** Checks unknown input field by field and collects every problem, so they can all be shown at once. */
class Checker {
  problems: string[] = [];
  private raw: Record<string, unknown>;
  constructor(raw: Record<string, unknown>) {
    this.raw = raw;
  }

  text(key: string, label: string, max: number, required: true): string;
  text(key: string, label: string, max: number, required: false): string | null;
  text(key: string, label: string, max: number, required: boolean): string | null {
    const v = this.raw[key] ?? "";
    if (typeof v !== "string") this.problems.push(`${label} must be text.`);
    else if (v.trim().length > max) this.problems.push(`${label} can be at most ${max} characters.`);
    else if (v.trim()) return v.trim();
    else if (required) this.problems.push(`${label} is required.`);
    return required ? "" : null;
  }

  url(key: string, label: string, required: true): string;
  url(key: string, label: string, required: false): string | null;
  url(key: string, label: string, required: boolean): string | null {
    const before = this.problems.length;
    const v = required ? this.text(key, label, 500, true) : this.text(key, label, 500, false);
    if (v && this.problems.length === before && !isHttps(v)) this.problems.push(`${label} must be a full address that starts with https://.`);
    return v;
  }

  bool(key: string, label: string): boolean {
    if (typeof this.raw[key] !== "boolean") this.problems.push(`${label} must be true or false.`);
    return this.raw[key] === true;
  }

  number(key: string, label: string, max: number, whole: boolean): number | null {
    const v = this.raw[key] ?? null;
    if (v === null) return null;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > max || (whole && !Number.isInteger(v))) {
      this.problems.push(`${label} must be a ${whole ? "whole " : ""}number from 0 to ${max}.`);
      return null;
    }
    return v;
  }

  /** A list of short texts. One text with commas ("GOTS, OCS") counts as a list too. */
  list(key: string, label: string): string[] {
    const v = this.raw[key] ?? [];
    const parts: unknown[] = (Array.isArray(v) ? v : [v]).flatMap((i: unknown) => (typeof i === "string" ? i.split(",") : [i]));
    if (parts.length > 30 || parts.some((i) => typeof i !== "string" || i.length > 100)) {
      this.problems.push(`${label} must be a list of at most 30 short texts.`);
      return [];
    }
    return parts.map((i) => String(i).trim()).filter(Boolean);
  }
}

/** Validates the product facts (the JSON file's fields). Throws an EcoError with every problem. */
export function parseFacts(raw: Record<string, unknown>): Facts {
  const c = new Checker(raw);
  const L = IMPORT_FIELDS;
  const sortOrder = c.number("sortOrder", L.sortOrder, 100000, true);
  if (sortOrder === null && c.problems.length === 0) c.problems.push(`${L.sortOrder} is required.`);
  if (!isAdvice(raw.advice)) c.problems.push(`${L.advice} must be start, later or verify_first.`);
  const priceCheckedOn = c.text("priceCheckedOn", L.priceCheckedOn, 10, false);
  if (priceCheckedOn && !isDate(priceCheckedOn)) c.problems.push(`${L.priceCheckedOn} must be a date like 2026-12-23.`);
  const sizeStandard = c.text("sizeStandard", L.sizeStandard, 10, false);
  if (sizeStandard && !["US", "EU"].includes(sizeStandard)) c.problems.push(`${L.sizeStandard} must be US, EU or empty.`);
  const facts: Facts = {
    sortOrder: sortOrder ?? 0,
    name: c.text("name", L.name, 200, true),
    advice: String(raw.advice),
    priceEur: c.number("priceEur", L.priceEur, 10000, false),
    priceCheckedOn,
    materialEu: c.text("materialEu", L.materialEu, 500, true),
    certificates: JSON.stringify(c.list("certificates", L.certificates)),
    certificateLabel: c.text("certificateLabel", L.certificateLabel, 200, false),
    category: c.text("category", L.category, 80, true),
    sizes: c.list("sizes", L.sizes).join(", "),
    sizeStandard,
    euCertificateStated: c.bool("euCertificateStated", L.euCertificateStated),
    printfulUrl: c.url("printfulUrl", L.printfulUrl, true),
    note: c.text("note", L.note, 3000, false),
  };
  if (c.problems.length > 0) throw new EcoError(c.problems);
  return facts;
}

/** Validates the owner's own fields, including the certificate rule. */
export function parseOwn(raw: Record<string, unknown>, facts: Pick<Facts, "euCertificateStated">): OwnFields {
  const c = new Checker(raw);
  const own: OwnFields = {
    inShop: c.bool("inShop", "In shop"),
    certificateVerified: c.bool("certificateVerified", "Certificate verified"),
    shopifyProductUrl: c.url("shopifyProductUrl", "Shopify product link", false),
    internalNotes: c.text("internalNotes", "Internal notes", 5000, false),
  };
  if (own.inShop && isBlocked({ ...facts, ...own })) c.problems.push(BLOCKED_MESSAGE);
  if (c.problems.length > 0) throw new EcoError(c.problems);
  return own;
}

// ── Changes ─────────────────────────────────────────────────

type Db = Pick<PrismaClient, "ecoProduct">;
const GONE = "This product no longer exists. Reload the page.";

export async function setAdvice(db: Db, id: unknown, advice: unknown): Promise<void> {
  if (!isEcoId(id)) throw new EcoError([GONE]);
  if (!isAdvice(advice)) throw new EcoError(["Unknown advice."]);
  const r = await db.ecoProduct.updateMany({ where: { id }, data: { advice } });
  if (r.count === 0) throw new EcoError([GONE]);
}

export async function setInShop(db: Db, id: unknown, inShop: unknown): Promise<void> {
  if (!isEcoId(id)) throw new EcoError([GONE]);
  if (typeof inShop !== "boolean") throw new EcoError(["In shop must be on or off."]);
  // The rule is part of the update itself, so it also holds when two changes happen at once.
  const allowed = inShop ? { OR: [{ euCertificateStated: true }, { certificateVerified: true }] } : {};
  const r = await db.ecoProduct.updateMany({ where: { id, ...allowed }, data: { inShop } });
  if (r.count > 0) return;
  throw new EcoError([(await db.ecoProduct.count({ where: { id } })) > 0 ? BLOCKED_MESSAGE : GONE]);
}

/** Stores the whole form. Facts that differ from before are remembered, so an import leaves them alone. */
export async function saveEcoProduct(db: Db, id: unknown, raw: Record<string, unknown>): Promise<void> {
  const current = isEcoId(id) ? await db.ecoProduct.findUnique({ where: { id } }) : null;
  if (!current) throw new EcoError([GONE]);
  const facts = parseFacts(raw);
  const own = parseOwn(raw, facts);
  const edited = new Set(current.editedFields.split(",").filter(Boolean));
  for (const f of FIELD_NAMES) if (f !== "advice" && facts[f] !== current[f]) edited.add(f);
  await db.ecoProduct.update({ where: { id: current.id }, data: { ...facts, ...own, editedFields: [...edited].join(",") } });
}

/** Adds a product by hand and returns its id, made from the name. */
export async function createEcoProduct(db: Db, raw: Record<string, unknown>): Promise<string> {
  const last = await db.ecoProduct.aggregate({ _max: { sortOrder: true } });
  const facts = parseFacts({ ...raw, sortOrder: raw.sortOrder ?? (last._max.sortOrder ?? 0) + 1 });
  const own = parseOwn(raw, facts);
  const base =
    facts.name
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "product";
  let id = base;
  for (let n = 2; await db.ecoProduct.count({ where: { id } }); n++) id = `${base}-${n}`;
  await db.ecoProduct.create({ data: { id, ...facts, ...own, editedFields: FIELD_NAMES.filter((f) => f !== "advice").join(",") } });
  return id;
}

// ── Import ──────────────────────────────────────────────────

export type ImportResult = {
  total: number;
  added: number;
  updated: number;
  unchanged: number;
  /** Names of products that are in shop while the new facts say the EU certificate isn't stated. */
  conflicts: string[];
};

/**
 * Imports the list from printful-eco-products.json (already parsed). `id` is the key: products that
 * exist get the file's facts, except advice, the owner's own fields and facts changed by hand.
 * Everything is checked first, and it's all or nothing. Products missing from the file stay.
 */
export async function importEcoProducts(db: Pick<PrismaClient, "ecoProduct" | "$transaction">, json: unknown): Promise<ImportResult> {
  const list = Array.isArray(json) ? json : (json as { products?: unknown } | null)?.products;
  if (!Array.isArray(list) || list.length === 0) throw new EcoError(["The file must hold a list of products."]);
  if (list.length > 1000) throw new EcoError(["The file can hold at most 1000 products."]);

  const problems: string[] = [];
  const items = new Map<string, Facts>();
  list.forEach((entry: unknown, i) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return void problems.push(`Product ${i + 1} isn't a product.`);
    const raw = entry as Record<string, unknown>;
    if (!isEcoId(raw.id)) return void problems.push(`Product ${i + 1} has no valid id.`);
    const id = raw.id;
    if (items.has(id)) return void problems.push(`${id} is in the file twice.`);
    const unknown = Object.keys(raw).filter((k) => k !== "id" && !(k in IMPORT_FIELDS));
    if (unknown.length > 0) problems.push(`${id}: unknown field ${unknown.join(", ")}.`);
    try {
      items.set(id, parseFacts(raw));
    } catch (e) {
      if (!(e instanceof EcoError)) throw e;
      problems.push(`${id}: ${e.message}`);
    }
  });
  if (problems.length > 0) throw new EcoError(problems);

  return db.$transaction(async (tx) => {
    const existing = new Map((await tx.ecoProduct.findMany()).map((p) => [p.id, p]));
    const result: ImportResult = { total: items.size, added: 0, updated: 0, unchanged: 0, conflicts: [] };
    for (const [id, facts] of items) {
      const current = existing.get(id);
      if (!current) {
        await tx.ecoProduct.create({ data: { id, ...facts } });
        result.added++;
        continue;
      }
      const keep = new Set(["advice", ...current.editedFields.split(",")]);
      const changes = Object.fromEntries(FIELD_NAMES.filter((f) => !keep.has(f) && facts[f] !== current[f]).map((f) => [f, facts[f]])) as Partial<Facts>;
      if (Object.keys(changes).length > 0) {
        await tx.ecoProduct.update({ where: { id }, data: changes });
        result.updated++;
      } else result.unchanged++;
      const now = { ...current, ...changes };
      if (now.inShop && isBlocked(now)) result.conflicts.push(now.name);
    }
    return result;
  });
}
