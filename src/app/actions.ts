"use server";
import { refresh, revalidatePath } from "next/cache";
import { after } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { aiSdkGenerate, configuredChain } from "@/classifier/providers";
import { DEMO_COOKIE, DEMO_READ_ONLY, isDemo } from "@/demo/mode";
import { CATEGORY_SLUGS } from "@/domain/categories";
import { TICKET_STATUSES } from "@/domain/tickets";
import { createAdminClient } from "@/lib/supabase-admin";
import { createSessionClient } from "@/lib/supabase-server";
import emails from "../../data/emails.json";
import { classifyTickets } from "@/server/classify-tickets";
import { InboundEmailSchema } from "@/server/import-emails";
import { createManualTicket, ManualTicketSchema, RateLimitError } from "@/server/manual-ticket";
import { SupabaseStore } from "@/server/supabase-store";
import { getViewer, homeFor, requireAdmin } from "@/server/viewer";

export type ActionResult = { ok: true } | { ok: false; error: string };
const Uuid = z.uuid();
const readOnly = { ok: false as const, error: DEMO_READ_ONLY };

// ── Sesión (R23) ───────────────────────────────────────────────────────────────
const Credentials = z.object({ email: z.email(), password: z.string().min(1) });

export async function signIn(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  if (isDemo()) return readOnly;
  const parsed = Credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { ok: false, error: "Introduce email y contraseña" };
  const db = await createSessionClient();
  const { error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, error: "Email o contraseña incorrectos" };
  const viewer = await getViewer();
  redirect(viewer ? homeFor(viewer.role) : "/login");
}

export async function signOut() {
  if (isDemo()) {
    (await cookies()).delete(DEMO_COOKIE);
    redirect("/login");
  }
  const db = await createSessionClient();
  await db.auth.signOut();
  redirect("/login");
}

// ── Responsable: mover un ticket (R16). RLS impide mover tickets ajenos (R24). ──
export async function moveTicket(id: string, status: string): Promise<ActionResult> {
  if (isDemo()) return { ok: true }; // el tablero lo mueve en pantalla; no se guarda nada
  const input = z.object({ id: Uuid, status: z.enum(TICKET_STATUSES) }).safeParse({ id, status });
  if (!input.success) return { ok: false, error: "Movimiento no válido" };
  const db = await createSessionClient();
  const { data, error } = await db.from("tickets").update({ status: input.data.status }).eq("id", input.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: "No se pudo mover el ticket" };
  return { ok: true };
}

// ── Administración ────────────────────────────────────────────────────────────
/** R13/R21: recategorizar. El trigger exige admin, conserva ai_category y reasigna (ADR-003). */
export async function recategorize(id: string, category: string): Promise<ActionResult> {
  if (isDemo()) return readOnly;
  const input = z.object({ id: Uuid, category: z.enum(CATEGORY_SLUGS) }).safeParse({ id, category });
  if (!input.success) return { ok: false, error: "Categoría no válida" };
  const db = await createSessionClient();
  const { data, error } = await db.from("tickets").update({ category: input.data.category }).eq("id", input.data.id).select("id");
  if (error || !data?.length) return { ok: false, error: "No se pudo cambiar la categoría" };
  refresh();
  return { ok: true };
}

const llm = () => ({ chain: configuredChain(), generate: aiSdkGenerate });

/** R21: reintentar la clasificación de uno o de todos los «Sin clasificar» (A6: nunca los ya clasificados). */
export async function retryClassification(id?: string): Promise<ActionResult> {
  if (isDemo()) return readOnly;
  await requireAdmin();
  if (id !== undefined && !Uuid.safeParse(id).success) return { ok: false, error: "Ticket no válido" };
  const r = await classifyTickets(new SupabaseStore(createAdminClient()), llm(), { ids: id ? [id] : undefined });
  refresh();
  return r.failed ? { ok: false, error: `${r.failed} de ${r.total} siguen sin clasificar` } : { ok: true };
}

/**
 * R2: importación desde administración. Inserta ya (idempotente) y clasifica después de responder
 * con `after()`: la interfaz recibe cada clasificación en tiempo real (R28) y lo que falle queda
 * «Sin clasificar» con reintento (R8, R21). Mismo caso de uso que `pnpm run import:emails`.
 */
export async function importAllEmails(): Promise<ActionResult & { inserted?: number }> {
  if (isDemo()) return readOnly;
  await requireAdmin();
  const store = new SupabaseStore(createAdminClient());
  const inserted = await store.insertNewEmails(z.array(InboundEmailSchema).parse(emails));
  after(async () => {
    await classifyTickets(store, llm());
  });
  refresh();
  return { ok: true, inserted };
}

export type ManualTicketState = { ok: false; error: string; fields?: Record<string, string> } | null;

/** R20 + A15: alta manual por el mismo camino que un correo, con límite por hora. */
export async function createTicket(_prev: ManualTicketState, form: FormData): Promise<ManualTicketState> {
  if (isDemo()) return readOnly;
  const admin = await requireAdmin();
  const input = Object.fromEntries(["fromName", "fromEmail", "subject", "body"].map((k) => [k, String(form.get(k) ?? "")]));
  const parsed = ManualTicketSchema.safeParse(input);
  if (!parsed.success) {
    const fields = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
    return { ok: false, error: "Revisa los campos marcados", fields };
  }
  let id: string;
  try {
    ({ id } = await createManualTicket(new SupabaseStore(createAdminClient()), parsed.data, admin.id, llm()));
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, error: e.message };
    return { ok: false, error: "No se pudo crear el ticket" };
  }
  revalidatePath("/admin");
  redirect(`/tickets/${id}`);
}

/** R29: cambiar el responsable de una categoría. RLS: solo admin; el trigger mueve los abiertos (A13). */
export async function changeOwner(slug: string, ownerId: string): Promise<ActionResult> {
  if (isDemo()) return readOnly;
  const input = z.object({ slug: z.enum(CATEGORY_SLUGS), ownerId: Uuid }).safeParse({ slug, ownerId });
  if (!input.success) return { ok: false, error: "Datos no válidos" };
  const db = await createSessionClient();
  const { data, error } = await db.from("categories").update({ owner_id: input.data.ownerId }).eq("slug", input.data.slug).select("slug");
  if (error || !data?.length) return { ok: false, error: "No se pudo cambiar el responsable" };
  refresh();
  return { ok: true };
}
