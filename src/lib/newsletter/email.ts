// Turns a newsletter (written in the admin's text editor, see src/lib/rich-text.ts) into an email:
// a simple HTML version with inline styles (what mail programs understand) and a plain-text
// version. Links and images on this site get the full https:// address, so they work from an inbox.
import { parseBlocks, type Inline } from "../rich-text";
import { absoluteUrl, SITE_NAME } from "../site";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = (href: string) => (href.startsWith("/") ? absoluteUrl(href) : href);

const FONT = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif`; // single quotes: it goes inside style="…"
const INK = "#111111";
const MUTED = "#6b6b6b";

function inlineHtml(nodes: Inline[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case "text":
          return esc(n.text);
        case "br":
          return "<br>";
        case "bold":
          return `<strong>${inlineHtml(n.children)}</strong>`;
        case "italic":
          return `<em>${inlineHtml(n.children)}</em>`;
        case "link":
          return n.href
            ? `<a href="${esc(abs(n.href))}" style="color:${INK};text-decoration:underline">${inlineHtml(n.children)}</a>`
            : inlineHtml(n.children);
      }
    })
    .join("");
}

function inlineText(nodes: Inline[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case "text":
          return n.text;
        case "br":
          return "\n";
        case "bold":
        case "italic":
          return inlineText(n.children);
        case "link": {
          const label = inlineText(n.children);
          if (!n.href || n.href.startsWith("#")) return label;
          const href = n.href.replace(/^mailto:/, "");
          return label === href ? label : `${label} (${abs(href)})`;
        }
      }
    })
    .join("");
}

function bodyHtml(body: string): string {
  const p = `margin:0 0 16px;font-size:16px;line-height:1.6;color:${INK}`;
  return parseBlocks(body)
    .map((b) => {
      switch (b.type) {
        case "heading":
          return b.level === 2
            ? `<h2 style="margin:28px 0 12px;font-size:22px;line-height:1.3;color:${INK}">${inlineHtml(b.children)}</h2>`
            : `<h3 style="margin:24px 0 10px;font-size:18px;line-height:1.4;color:${INK}">${inlineHtml(b.children)}</h3>`;
        case "paragraph":
          return `<p style="${p}">${inlineHtml(b.children)}</p>`;
        case "list": {
          const tag = b.ordered ? "ol" : "ul";
          return `<${tag} style="margin:0 0 16px;padding-left:22px;font-size:16px;line-height:1.6;color:${INK}">${b.items
            .map((it) => `<li style="margin:0 0 6px">${inlineHtml(it)}</li>`)
            .join("")}</${tag}>`;
        }
        case "quote":
          return `<blockquote style="margin:0 0 16px;padding-left:14px;border-left:3px solid ${INK};font-size:17px;line-height:1.6;color:${INK}">${inlineHtml(b.children)}</blockquote>`;
        case "image":
          return `<p style="margin:0 0 16px"><img src="${esc(abs(b.src))}" alt="${esc(b.alt)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:0"></p>`;
        case "hr":
          return `<hr style="border:0;border-top:1px solid #e5e5e5;margin:24px 0">`;
      }
    })
    .join("\n");
}

function bodyText(body: string): string {
  return parseBlocks(body)
    .map((b) => {
      switch (b.type) {
        case "heading":
          return inlineText(b.children).toUpperCase();
        case "paragraph":
          return inlineText(b.children);
        case "list":
          return b.items.map((it, i) => `${b.ordered ? `${i + 1}.` : "-"} ${inlineText(it)}`).join("\n");
        case "quote":
          return `> ${inlineText(b.children)}`;
        case "image":
          return b.alt ? `[${b.alt}]` : "";
        case "hr":
          return "----------";
      }
    })
    .filter(Boolean)
    .join("\n\n");
}

/** The newsletter as email: { html, text }. unsubscribeLink goes at the bottom of both. */
export function renderNewsletter({ subject, body, unsubscribeLink }: { subject: string; body: string; unsubscribeLink: string }) {
  const home = absoluteUrl("/");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f4">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff">
<tr><td style="padding:28px 40px 8px;font-family:${FONT}">
<a href="${esc(home)}" style="font-size:15px;font-weight:700;letter-spacing:6px;color:${INK};text-decoration:none">${esc(SITE_NAME.toUpperCase())}</a>
</td></tr>
<tr><td style="padding:16px 40px 24px;font-family:${FONT}">
${bodyHtml(body)}
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td style="padding:20px 40px;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};text-align:center">
You're getting this email because you signed up for the ${esc(SITE_NAME)} newsletter at <a href="${esc(home)}" style="color:${MUTED}">${esc(home.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>.<br>
<a href="${esc(unsubscribeLink)}" style="color:${MUTED};text-decoration:underline">Unsubscribe</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    bodyText(body),
    "",
    "--",
    `You're getting this email because you signed up for the ${SITE_NAME} newsletter at ${home}`,
    `Unsubscribe: ${unsubscribeLink}`,
  ].join("\n");

  return { html, text };
}
