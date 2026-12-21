/**
 * Demo pública (NEXT_PUBLIC_DEMO=1): Supabase real con sus permisos, entrada sin contraseña,
 * sin llamadas a ningún LLM ni altas de texto libre, y datos que se restauran cada día (ADR-006).
 * Sin la variable, la app es la completa.
 */
export const isDemo = () => process.env.NEXT_PUBLIC_DEMO === "1";

export const DEMO_DISABLED = "Desactivado en la demo pública";
