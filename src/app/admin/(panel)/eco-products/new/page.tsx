import Link from "next/link";
import { PageTitle } from "@/components/admin/Card";
import { EcoProductForm } from "@/components/admin/EcoProductForm";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function NewEcoProduct() {
  await requireAdmin();
  const categories = await prisma.ecoProduct.findMany({ distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } });
  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/eco-products" className="text-neutral-600 underline underline-offset-4 hover:text-black">
          ← Eco products
        </Link>
      </p>
      <PageTitle title="Add eco product" />
      <EcoProductForm categories={categories.map((c) => c.category)} />
    </>
  );
}
