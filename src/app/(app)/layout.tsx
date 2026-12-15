import { Suspense } from "react";
import { AppHeader } from "@/components/app-header";
import { RealtimeRefresh } from "@/components/realtime-refresh";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Suspense fallback={<div className="h-14 border-b border-slate-200 bg-white" />}>
        <AppHeader />
      </Suspense>
      <RealtimeRefresh />
      <main className="mx-auto w-full max-w-7xl flex-1 p-4">{children}</main>
    </>
  );
}
