import Link from "next/link";
import { Card, PageTitle, SavedNotice } from "@/components/admin/Card";
import { EcoImport } from "@/components/admin/EcoImport";
import { EcoProductTable } from "@/components/admin/EcoProductTable";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ADVICE } from "@/lib/eco-products";

export default async function EcoProductsAdmin({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  await requireAdmin();
  const [{ deleted }, products] = await Promise.all([searchParams, prisma.ecoProduct.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] })]);
  const counts = [
    { label: "Total", n: products.length },
    { label: "In shop", n: products.filter((p) => p.inShop).length },
    ...ADVICE.map((a) => ({ label: a.label, n: products.filter((p) => p.advice === a.value).length })),
  ];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <PageTitle title="Eco products" description="Printful's organic and recycled products you could sell. Only visible here, never in the shop." />
        <Link href="/admin/eco-products/new" className="mb-8 bg-black px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800">
          Add product
        </Link>
      </div>
      <SavedNotice show={deleted === "1"}>Product deleted.</SavedNotice>

      {products.length === 0 ? (
        <Card title="No products yet">
          <EcoImport />
        </Card>
      ) : (
        <>
          <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {counts.map((c) => (
              <div key={c.label} className="flex flex-col-reverse border border-neutral-200 bg-white px-4 py-3">
                <dt className="text-xs text-neutral-600">{c.label}</dt>
                <dd className="text-2xl font-semibold text-black">{c.n}</dd>
              </div>
            ))}
          </dl>
          <EcoProductTable products={products} />
          <details className="mt-8 border border-neutral-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium text-black">Import from file</summary>
            <div className="mt-4">
              <EcoImport />
            </div>
          </details>
        </>
      )}
    </>
  );
}
