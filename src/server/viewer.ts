import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isDemo } from "@/demo/mode";
import { demoUser } from "@/demo/session";
import { createSessionClient } from "@/lib/supabase-server";

export type Viewer = { id: string; email: string; fullName: string; role: "admin" | "owner" };

/** Usuario de la sesión actual con su perfil. Solo para la interfaz: la autorización real es RLS (ADR-002). */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (isDemo()) {
    const u = await demoUser();
    return u && { id: u.id, email: "", fullName: u.name, role: u.role };
  }
  const db = await createSessionClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data: profile } = await db.from("profiles").select("full_name, role").eq("id", auth.user.id).single();
  if (!profile) return null;
  return { id: auth.user.id, email: auth.user.email ?? "", fullName: profile.full_name, role: profile.role };
});

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}

export async function requireAdmin(): Promise<Viewer> {
  const v = await requireViewer();
  if (v.role !== "admin") redirect("/board");
  return v;
}

export const homeFor = (role: Viewer["role"]) => (role === "admin" ? "/admin" : "/board");
