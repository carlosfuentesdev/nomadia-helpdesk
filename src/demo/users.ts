import type { CategorySlug } from "@/domain/categories";

/** Los usuarios de la demo. No tienen contraseña conocida: la entrada la abre el servidor. */
export type DemoUser = { email: string; name: string; role: "admin" | "owner"; category: CategorySlug | null };

export const DEMO_PEOPLE: readonly DemoUser[] = [
  { email: "admin@nomadia.demo", name: "Admin Nomadia", role: "admin", category: null },
  { email: "lucia.ferrer@nomadia.demo", name: "Lucía Ferrer", role: "owner", category: "reservas" },
  { email: "marc.oliver@nomadia.demo", name: "Marc Oliver", role: "owner", category: "facturacion" },
  { email: "irene.salas@nomadia.demo", name: "Irene Salas", role: "owner", category: "incidencias" },
  { email: "dani.pons@nomadia.demo", name: "Dani Pons", role: "owner", category: "soporte_tecnico" },
];

export const findDemoUser = (email: unknown) => DEMO_PEOPLE.find((u) => u.email === email) ?? null;
