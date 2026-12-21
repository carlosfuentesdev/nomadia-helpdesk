import type { CategorySlug } from "@/domain/categories";

/** Los mismos cinco usuarios que crea `pnpm seed`, sin contraseña: en la demo se elige con quién entrar. */
export type DemoUser = { key: string; id: string; name: string; role: "admin" | "owner"; category: CategorySlug | null };

export const DEMO_PEOPLE: readonly DemoUser[] = [
  { key: "admin", id: "00000000-0000-4000-8000-000000000001", name: "Admin Nomadia", role: "admin", category: null },
  { key: "lucia", id: "00000000-0000-4000-8000-000000000002", name: "Lucía Ferrer", role: "owner", category: "reservas" },
  { key: "marc", id: "00000000-0000-4000-8000-000000000003", name: "Marc Oliver", role: "owner", category: "facturacion" },
  { key: "irene", id: "00000000-0000-4000-8000-000000000004", name: "Irene Salas", role: "owner", category: "incidencias" },
  { key: "dani", id: "00000000-0000-4000-8000-000000000005", name: "Dani Pons", role: "owner", category: "soporte_tecnico" },
];

export const findDemoUser = (key: string | undefined) => DEMO_PEOPLE.find((u) => u.key === key) ?? null;
