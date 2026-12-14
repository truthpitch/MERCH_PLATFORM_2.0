// The standard "Our promise" page (/our-promise): what TruthPitch products are made of and how they
// are made. Used until the admin writes their own (admin → Legal); hidden until switched on there.
//
// Written for the EU rules on green claims (Directive (EU) 2024/825, in force from 27 September 2026):
// only specific facts that can be backed up (fabric, certification, made to order, packaging), no
// general labels like "eco-friendly", "green", "sustainable" or "climate neutral".
// The facts come from Printful's product and help pages (December 2026). Check them against Printful's
// current product pages before switching the page on, and whenever a product is added or changed.
// Same formatting as blog posts.

export const DEFAULT_OUR_PROMISE = `We'd rather tell you exactly what's in our products than use vague words like "eco-friendly". Here are the facts.

## Made to order

Nothing is made in advance. Your item is **printed only after you order it**, by our production partner **Printful**. We don't keep stock, so we don't produce clothes that might never be sold.

## What our products are made of

- **Organic Cotton Creator 2.0 T-shirt** (Stanley/Stella): **100% organic ring-spun cotton**. The organic cotton is certified under the **Global Organic Textile Standard (GOTS)** and the **Organic Content Standard (OCS)**, and the fabric is certified under **OEKO-TEX Standard 100**, which means it was tested for harmful substances.
- **Organic Mid-Weight Drummer 2.0 Hoodie** (Stanley/Stella): **85% organic cotton, 15% recycled polyester** (European production). The organic cotton is certified under **GOTS** and **OCS**.
- **Organic dad hat** (Econscious): **100% organic cotton**.

Each product page lists the material of that product. Certifications are held by the manufacturer of the garment, not by TruthPitch.

## Packaging

Printful ships your order in a plastic mailer bag made with **at least 70% post-consumer recycled plastic** (plastic that people already used and recycled). In most places, plastic bags don't go in the household recycling bin: take the mailer to a collection point for plastic film, often found at supermarkets.

## What we don't claim

Making and shipping clothes always has an impact on the environment: growing cotton, printing, transport and packaging all use resources. So we don't call our products "eco-friendly", "green" or "climate neutral". We just tell you what they're made of and how, so you can decide for yourself.

Questions about a material or a certificate? [Contact us](/contact) and we'll send you the details.
`;

export const ourPromise = (s: { ourPromiseText: string }) => s.ourPromiseText.trim() || DEFAULT_OUR_PROMISE;
