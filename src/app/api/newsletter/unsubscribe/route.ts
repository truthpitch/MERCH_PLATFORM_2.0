// One-click unsubscribe (RFC 8058), used by the "Unsubscribe" button that Gmail, Apple Mail and
// others show next to a newsletter (List-Unsubscribe header, see src/lib/newsletter/send.ts).
// The mail program POSTs here; nothing to click on our side. Someone opening the address in a
// browser is sent to the normal unsubscribe page instead.
import { NextResponse } from "next/server";
import { unsubscribe } from "@/lib/newsletter/subscribers";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  const ok = await unsubscribe(token);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  // Built from the site's public address: behind Hostinger's proxy request.url can be an internal one.
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return NextResponse.redirect(absoluteUrl(`/newsletter/unsubscribe?token=${encodeURIComponent(token)}`), 303);
}
