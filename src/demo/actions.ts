"use server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase-admin";
import { createSessionClient } from "@/lib/supabase-server";
import { isDemo } from "./mode";
import { findDemoUser } from "./users";

/**
 * Entra como uno de los usuarios de la demo, sin contraseña: el servidor pide a Supabase un enlace
 * de un solo uso y lo canjea al momento. Solo existe un enlace vivo por usuario, así que si dos
 * visitantes entran a la vez como el mismo, uno falla: por eso se reintenta.
 */
export async function enterDemo(_prev: string | null, form: FormData): Promise<string | null> {
  const user = isDemo() ? findDemoUser(form.get("user")) : null;
  if (!user) return "Usuario no válido";
  const admin = createAdminClient();
  const db = await createSessionClient();
  let entered = false;
  for (let i = 0; i < 3 && !entered; i++) {
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: user.email });
    if (link.error) continue;
    entered = !(await db.auth.verifyOtp({ type: "email", token_hash: link.data.properties.hashed_token })).error;
  }
  if (!entered) return "No se pudo entrar. Prueba otra vez en unos segundos.";
  redirect(user.role === "admin" ? "/admin" : "/board");
}
