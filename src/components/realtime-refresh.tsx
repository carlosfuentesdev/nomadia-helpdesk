"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createBrowserSupabase } from "@/lib/supabase-browser";

/** R28 · A17: cualquier cambio en tickets que RLS deje ver al usuario refresca la vista sin recargar. */
export function RealtimeRefresh() {
  const router = useRouter();
  useEffect(() => {
    const db = createBrowserSupabase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = db
      .channel("tickets-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => router.refresh(), 300); // agrupa ráfagas (p. ej. una importación)
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      void db.removeChannel(channel);
    };
  }, [router]);
  return null;
}
