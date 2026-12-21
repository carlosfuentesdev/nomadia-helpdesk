"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, isDemo } from "./mode";
import { findDemoUser } from "./users";

export async function enterDemo(form: FormData) {
  const user = isDemo() ? findDemoUser(String(form.get("user") ?? "")) : null;
  if (!user) redirect("/login");
  (await cookies()).set(DEMO_COOKIE, user.key, { httpOnly: true, secure: true, sameSite: "lax", path: "/" });
  redirect(user.role === "admin" ? "/admin" : "/board");
}
