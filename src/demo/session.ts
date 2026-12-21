import "server-only";
import { cookies } from "next/headers";
import { DEMO_COOKIE } from "./mode";
import { findDemoUser } from "./users";

/** Usuario elegido en la demo. No protege nada: todos los datos de la demo son públicos y ficticios. */
export const demoUser = async () => findDemoUser((await cookies()).get(DEMO_COOKIE)?.value);
