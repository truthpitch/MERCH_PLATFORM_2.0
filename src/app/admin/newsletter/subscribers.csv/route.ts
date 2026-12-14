// GET /admin/newsletter/subscribers.csv: the subscriber list as a spreadsheet file (admin only).
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** One CSV cell. Cells starting with = + - @ get a ' so spreadsheet programs don't run them as formulas. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
const iso = (d: Date | null) => (d ? d.toISOString().replace("T", " ").slice(0, 16) + " UTC" : "");

export async function GET() {
  if (!(await isAdmin())) return new Response("Not found", { status: 404 });
  const rows = await prisma.newsletterSubscriber.findMany({ orderBy: [{ status: "asc" }, { createdAt: "asc" }] });
  const lines = [
    ["email", "status", "signed_up", "confirmed", "unsubscribed"].join(","),
    ...rows.map((r) => [r.email, r.status, iso(r.createdAt), iso(r.confirmedAt), iso(r.unsubscribedAt)].map(cell).join(",")),
  ];
  const stamp = new Date().toISOString().slice(0, 10);
  // ﻿: lets Excel open the file as UTF-8.
  return new Response("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="newsletter-subscribers-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
