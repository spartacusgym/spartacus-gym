import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { HOME_PATH } from "@/features/auth/domain/route-access";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { getSession } from "@/features/auth/server/session";
import logo from "../../../../public/brand/spartacus-logo.png";

export const metadata: Metadata = { title: "Ingresar" };

export default async function SignInPage() {
  if (await getSession()) redirect(HOME_PATH);

  return (
    <div className="grid gap-8">
      <div className="grid justify-items-center gap-3 text-center">
        <Image src={logo} alt="Spartacus Gym" priority className="h-auto w-48 sm:w-56" />
        <p className="text-sm text-muted-foreground">Gestión de socios · solo personal autorizado</p>
      </div>
      <div className="rounded-xl border bg-card p-6 shadow-2xl shadow-black/40">
        <h1 className="mb-5 text-xl">Ingresar</h1>
        <SignInForm />
      </div>
      <p className="text-center text-xs text-muted-foreground">
        ¿Olvidaste tu contraseña? Pídele al administrador que la restablezca.
      </p>
    </div>
  );
}
