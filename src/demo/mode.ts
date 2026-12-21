/**
 * Demo pública de solo lectura: sin Supabase, sin claves y sin llamadas a ningún LLM.
 * Se activa con NEXT_PUBLIC_DEMO=1 en el despliegue; sin la variable, la app es la completa.
 */
export const isDemo = () => process.env.NEXT_PUBLIC_DEMO === "1";

export const DEMO_COOKIE = "demo-user";
export const DEMO_READ_ONLY = "La demo pública es de solo lectura";
