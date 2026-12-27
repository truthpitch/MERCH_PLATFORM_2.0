// Tests for the eco products import and rules (src/lib/eco-products.ts). Run with `npm test`
// (Node 22.18 or newer). Uses a temporary database, never the one in DATABASE_URL.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, beforeEach, test } from "node:test";
import { PrismaClient } from "@prisma/client";
import { BLOCKED_MESSAGE, createEcoProduct, importEcoProducts, parseFacts, saveEcoProduct, setAdvice, setInShop } from "../src/lib/eco-products.ts";

const dir = mkdtempSync(path.join(tmpdir(), "eco-test-"));
const url = `file:${path.join(dir, "test.db").replaceAll("\\", "/")}`;
execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
let db = new PrismaClient({ datasourceUrl: url });

beforeEach(() => db.ecoProduct.deleteMany());
after(async () => {
  await db.$disconnect();
  rmSync(dir, { recursive: true, force: true });
});

const product = (n, changes = {}) => ({
  id: `product-${n}`,
  sortOrder: n,
  name: `Product ${n}`,
  advice: n <= 11 ? "start" : n <= 33 ? "later" : "verify_first",
  priceEur: 10 + n / 4,
  priceCheckedOn: "2026-12-23",
  materialEu: "85% organic cotton, 15% recycled polyester",
  certificates: ["GOTS", "OCS"],
  certificateLabel: "GOTS, OCS (some variants)",
  category: "T-shirts",
  sizes: "S - 2XL",
  sizeStandard: n % 2 ? "US" : null,
  euCertificateStated: n <= 33,
  printfulUrl: `https://www.printful.com/custom/${n}`,
  note: null,
  ...changes,
});
const list = (changes = {}) => Array.from({ length: 43 }, (_, i) => product(i + 1, changes));
const get = (n) => db.ecoProduct.findUnique({ where: { id: `product-${n}` } });
const refused = (promise, text) => assert.rejects(promise, (e) => e.problems?.some((p) => p.includes(text)) || assert.fail(`unexpected: ${e.message}`));
/** A stored product as the form sends it. */
const form = (p, changes) => ({ ...p, certificates: JSON.parse(p.certificates).join(", "), ...changes });

test("importing twice adds nothing twice", async () => {
  assert.deepEqual(await importEcoProducts(db, list()), { total: 43, added: 43, updated: 0, unchanged: 0, conflicts: [] });
  assert.deepEqual(await importEcoProducts(db, list()), { total: 43, added: 0, updated: 0, unchanged: 43, conflicts: [] });
  const groups = await db.ecoProduct.groupBy({ by: ["advice"], _count: true });
  assert.deepEqual(Object.fromEntries(groups.map((g) => [g.advice, g._count])), { start: 11, later: 22, verify_first: 10 });
});

test("a second import keeps the owner's fields and hand edits, and updates the rest", async () => {
  await importEcoProducts(db, list());
  await setAdvice(db, "product-1", "later");
  await setInShop(db, "product-1", true);
  await saveEcoProduct(db, "product-40", form(await get(40), {
    certificateVerified: true, inShop: true, shopifyProductUrl: "https://shop.test/p", internalNotes: "Mine", materialEu: "Changed by hand",
  }));
  await db.$disconnect(); // like a restart
  db = new PrismaClient({ datasourceUrl: url });

  const r = await importEcoProducts(db, list({ priceEur: 99, materialEu: "New material", advice: "start" }));
  assert.equal(r.updated, 43);
  const [a, b] = [await get(1), await get(40)];
  assert.deepEqual([a.advice, a.inShop, a.priceEur, a.materialEu], ["later", true, 99, "New material"]);
  assert.deepEqual(
    [b.advice, b.inShop, b.certificateVerified, b.shopifyProductUrl, b.internalNotes, b.materialEu, b.priceEur],
    ["verify_first", true, true, "https://shop.test/p", "Mine", "Changed by hand", 99],
  );
});

test("without a verified EU certificate a product can't be in shop", async () => {
  await importEcoProducts(db, list());
  await refused(setInShop(db, "product-40", true), BLOCKED_MESSAGE);
  await refused(saveEcoProduct(db, "product-40", form(await get(40), { inShop: true })), BLOCKED_MESSAGE);
  await refused(createEcoProduct(db, { ...product(50), inShop: true, certificateVerified: false }), BLOCKED_MESSAGE);
  assert.equal(await db.ecoProduct.count({ where: { inShop: true } }), 0);
  assert.equal(await db.ecoProduct.count(), 43);

  await saveEcoProduct(db, "product-40", form(await get(40), { certificateVerified: true }));
  await setInShop(db, "product-40", true);
  // Verified can't be switched off while it's in shop.
  await refused(saveEcoProduct(db, "product-40", form(await get(40), { certificateVerified: false })), BLOCKED_MESSAGE);
  assert.equal((await get(40)).certificateVerified, true);
});

test("the import warns when a product in shop loses its EU statement", async () => {
  await importEcoProducts(db, list());
  await setInShop(db, "product-1", true);
  assert.deepEqual((await importEcoProducts(db, list({ euCertificateStated: false }))).conflicts, ["Product 1"]);
});

test("bad input is refused", async () => {
  for (const [changes, text] of [
    [{ printfulUrl: "http://www.printful.com/x" }, "https://"],
    [{ printfulUrl: "javascript:alert(1)" }, "https://"],
    [{ advice: "maybe" }, "Advice"],
    [{ priceEur: "12" }, "price"],
    [{ priceEur: NaN }, "price"],
    [{ priceEur: -1 }, "price"],
    [{ priceCheckedOn: "2026-02-31" }, "date"],
    [{ euCertificateStated: "false" }, "true or false"],
    [{ name: " " }, "Name"],
  ])
    assert.throws(() => parseFacts(product(1, changes)), (e) => e.message.includes(text), JSON.stringify(changes));
  await importEcoProducts(db, [product(1)]);
  await refused(saveEcoProduct(db, "product-1", form(await get(1), { shopifyProductUrl: "http://shop.test" })), "https://");
  await refused(setAdvice(db, "product-1", "x"), "advice");
  await refused(setInShop(db, "product-1", "yes"), "on or off");
  await refused(setInShop(db, { not: "" }, true), "no longer exists");
});

test("an import with one mistake changes nothing", async () => {
  await refused(importEcoProducts(db, [product(1), product(2, { advice: "?" })]), "product-2");
  await refused(importEcoProducts(db, [product(1), product(1)]), "twice");
  await refused(importEcoProducts(db, [product(1, { extra: 1 })]), "unknown field extra");
  await refused(importEcoProducts(db, {}), "list");
  assert.equal(await db.ecoProduct.count(), 0);
});

test("products added by hand get their own id and stay out of the import's way", async () => {
  const first = await createEcoProduct(db, { ...product(1), sortOrder: null, name: "Tôte bag!", inShop: false, certificateVerified: false });
  const second = await createEcoProduct(db, { ...product(1), sortOrder: null, name: "Tote bag", inShop: false, certificateVerified: false });
  assert.deepEqual([first, second], ["tote-bag", "tote-bag-2"]);
  await importEcoProducts(db, [product(1, { id: "tote-bag", name: "From file" })]);
  assert.equal((await db.ecoProduct.findUnique({ where: { id: "tote-bag" } })).name, "Tôte bag!");
});
