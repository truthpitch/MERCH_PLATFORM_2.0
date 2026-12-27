// Imports the eco products list into the database in DATABASE_URL (see src/lib/eco-products.ts).
//   npm run eco:import                      uses prisma/seed/printful-eco-products.json
//   npm run eco:import -- path/to/file.json
// Needs Node 22.18 or newer. On the live site, use Import in Admin → Eco products instead.
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { importEcoProducts } from "../src/lib/eco-products.ts";

const file = path.resolve(process.argv[2] ?? "prisma/seed/printful-eco-products.json");
const prisma = new PrismaClient();
try {
  const r = await importEcoProducts(prisma, JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")));
  console.log(`Database: ${process.env.DATABASE_URL}`);
  console.log(`${r.total} products in the file: ${r.added} added, ${r.updated} updated, ${r.unchanged} unchanged.`);
  if (r.conflicts.length > 0) console.warn(`In shop without a verified EU certificate: ${r.conflicts.join("; ")}`);
} catch (e) {
  console.error(`Import failed, nothing was changed.\n${(e.problems ?? [e.message]).join("\n")}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
