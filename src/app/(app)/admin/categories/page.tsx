import { Suspense } from "react";
import { OwnerSelect } from "@/components/admin-controls";
import { CategoryBadge, Panel, Skeleton } from "@/components/ui";
import { isDemo } from "@/demo/mode";
import { CATEGORY_DESCRIPTIONS } from "@/domain/categories";
import { listCategoriesWithOwner, listProfiles } from "@/server/queries";
import { requireAdmin } from "@/server/viewer";

export const metadata = { title: "Responsables · Nomadia Soporte" };

export default function CategoriesPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Responsables por categoría</h1>
      <p className="mb-4 text-sm text-slate-600">Al cambiar un responsable, sus tickets abiertos pasan al nuevo; los resueltos se quedan como están.</p>
      <Suspense fallback={<Skeleton lines={4} />}>
        <Categories />
      </Suspense>
    </>
  );
}

async function Categories() {
  await requireAdmin();
  const [categories, profiles] = await Promise.all([listCategoriesWithOwner(), listProfiles()]);
  const owners = profiles.filter((p) => p.role === "owner");
  return (
    <Panel>
      <ul className="divide-y divide-slate-100">
        {categories.map((c) => (
          <li key={c.slug} className="flex flex-wrap items-center gap-3 py-3">
            <CategoryBadge category={c.slug} />
            <span className="flex-1 text-sm text-slate-600">{CATEGORY_DESCRIPTIONS[c.slug]}</span>
            {isDemo()
              ? <span className="text-sm font-medium">{owners.find((o) => o.id === c.owner_id)?.full_name}</span>
              : <OwnerSelect slug={c.slug} ownerId={c.owner_id} owners={owners} />}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
