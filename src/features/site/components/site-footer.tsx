import Image from "next/image";
import Link from "next/link";
import { SIGN_IN_PATH } from "@/features/auth/domain/route-access";
import logo from "../../../../public/brand/spartacus-logo.png";

export function SiteFooter() {
  return (
    <footer className="border-t pb-24 md:pb-0">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <div className="flex items-center gap-3">
          <Image src={logo} alt="" className="size-10" />
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Spartacus Gym</p>
        </div>
        <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 sm:justify-end">
          <Link href="/politica-de-datos" className="inline-flex min-h-11 items-center text-xs text-muted-foreground hover:text-foreground">
            Política de datos personales
          </Link>
          <Link href={SIGN_IN_PATH} className="inline-flex min-h-11 items-center text-xs text-muted-foreground hover:text-foreground">
            Acceso personal
          </Link>
        </nav>
      </div>
    </footer>
  );
}
