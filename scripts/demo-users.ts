// Credenciales de DEMOSTRACIÓN exigidas por el enunciado (§4.6): se publican en el README a propósito.
// No dan acceso a nada fuera de esta aplicación de prueba.
export const DEMO_PASSWORD = "Nomadia-Demo-2026";

export const DEMO_USERS = [
  { email: "admin@nomadia.demo", name: "Admin Nomadia", role: "admin", category: null },
  { email: "lucia.ferrer@nomadia.demo", name: "Lucía Ferrer", role: "owner", category: "reservas" },
  { email: "marc.oliver@nomadia.demo", name: "Marc Oliver", role: "owner", category: "facturacion" },
  { email: "irene.salas@nomadia.demo", name: "Irene Salas", role: "owner", category: "incidencias" },
  { email: "dani.pons@nomadia.demo", name: "Dani Pons", role: "owner", category: "soporte_tecnico" },
] as const;
