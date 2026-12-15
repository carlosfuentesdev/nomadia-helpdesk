// Dominio puro: sin dependencias del proyecto (ver ARCHITECTURE.md).
export const CATEGORY_SLUGS = ["reservas", "facturacion", "incidencias", "soporte_tecnico"] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  reservas: "Reservas y modificaciones",
  facturacion: "Facturación y pagos",
  incidencias: "Incidencias en destino",
  soporte_tecnico: "Acceso y soporte técnico",
};

/** Definiciones del enunciado (§2). Son la fuente del prompt y del seed. */
export const CATEGORY_DESCRIPTIONS: Record<CategorySlug, string> = {
  reservas:
    "Crear, modificar, cancelar o confirmar una reserva antes del viaje: fechas, nombres, ocupación, régimen, peticiones especiales, bonos, grupos.",
  facturacion: "Facturas, cargos, reembolsos, extractos, comisiones, crédito y forma de pago.",
  incidencias:
    "Fallos del servicio prestado por el proveedor, durante el viaje o después: el hotel no tiene la reserva, overbooking, habitación distinta a la contratada, traslado que no aparece, reclamaciones por la estancia.",
  soporte_tecnico:
    "Problemas con la plataforma: acceso al portal, usuarios y permisos, errores del portal o de la API, credenciales e integraciones.",
};

export function isCategorySlug(value: unknown): value is CategorySlug {
  return typeof value === "string" && (CATEGORY_SLUGS as readonly string[]).includes(value);
}
