import { redirect } from "next/navigation";

// El proxy encamina por rol antes de llegar aquí; esto es solo la red de seguridad.
export default function Home() {
  redirect("/login");
}
