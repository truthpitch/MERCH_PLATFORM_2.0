"use server";

import { redirect } from "next/navigation";
import { unsubscribe } from "@/lib/newsletter/subscribers";

export async function unsubscribeAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const ok = await unsubscribe(token);
  redirect(`/newsletter/unsubscribe?token=${encodeURIComponent(token)}&${ok ? "done=1" : "bad=1"}`);
}
