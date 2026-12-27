import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEcoProductAction } from "@/app/admin/eco-actions";
import { PageTitle, SavedNotice } from "@/components/admin/Card";
import { EcoProductForm } from "@/components/admin/EcoProductForm";
import { smallButtonClass } from "@/components/admin/styles";
import { ConfirmButton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { IMPORT_FIELDS, isEcoId, type ImportField } from "@/lib/eco-products";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; added?: string }> };

const when = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Amsterdam" });

export default async function EcoProductDetails({ params, searchParams }: Props) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [product, categories] = await Promise.all([
    isEcoId(id) ? prisma.ecoProduct.findUnique({ where: { id } }) : null,
    prisma.ecoProduct.findMany({ distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } }),
  ]);
  if (!product) notFound();
  const edited = product.editedFields.split(",").filter(Boolean) as ImportField[];

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/eco-products" className="text-neutral-600 underline underline-offset-4 hover:text-black">
          ← Eco products
        </Link>
      </p>
      <PageTitle title={product.name} />
      <SavedNotice show={sp.saved === "1"} />
      <SavedNotice show={sp.added === "1"}>Product added.</SavedNotice>
      <EcoProductForm key={product.updatedAt.getTime()} product={product} categories={categories.map((c) => c.category)} />

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-neutral-200 pt-6 text-xs text-neutral-600">
        <div className="min-w-0 break-words">
          <p>ID: {product.id}</p>
          <p>
            Added {when(product.createdAt)}, last changed {when(product.updatedAt)}
          </p>
          {edited.length > 0 && <p>Changed by hand, so an import leaves these alone: {edited.map((f) => IMPORT_FIELDS[f] ?? f).join(", ")}</p>}
        </div>
        <form action={deleteEcoProductAction}>
          <input type="hidden" name="id" value={product.id} />
          <ConfirmButton message={`Delete "${product.name}" with your notes? This can't be undone.`} className={smallButtonClass}>
            Delete product
          </ConfirmButton>
        </form>
      </div>
    </>
  );
}
