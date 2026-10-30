import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/features/site/components/site-footer";
import { whatsappLink } from "@/features/site/domain/whatsapp";
import { getPublicSite } from "@/features/site/server/queries";
import logo from "../../../../public/brand/spartacus-logo.png";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Política de tratamiento de datos personales",
  description: "Cómo Spartacus Gym recoge, usa y protege tus datos personales, y cómo puedes ejercer tus derechos.",
  alternates: { canonical: "/politica-de-datos" },
};

const RIGHTS = [
  "Conocer, actualizar y rectificar tus datos personales.",
  "Solicitar prueba de la autorización que nos diste, salvo los casos en que la ley no la exige.",
  "Ser informado, cuando lo pidas, sobre el uso que se ha dado a tus datos.",
  "Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) por infracciones a la ley.",
  "Revocar la autorización y solicitar la supresión de tus datos cuando no se respeten los principios y garantías legales, o cuando ya no exista una relación con el gimnasio que lo impida.",
  "Acceder de forma gratuita a tus datos personales que hayan sido objeto de tratamiento.",
];

export default async function DataPolicyPage() {
  const { site } = await getPublicSite();
  const contactHref = whatsappLink(site.whatsapp, "Hola, quiero hacer una consulta sobre mis datos personales.");

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="Spartacus Gym, volver al inicio" className="flex items-center rounded-md">
            <Image src={logo} alt="" className="size-10 w-auto" />
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">
            Volver al sitio
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-3xl sm:text-5xl">Política de tratamiento de datos personales</h1>
        <p className="mt-3 text-sm text-muted-foreground">Versión 1.0 · octubre de 2026</p>

        <div className="mt-10 grid gap-10 text-muted-foreground [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-foreground [&_ul]:grid [&_ul]:gap-2">
          <section>
            <h2>1. Quiénes somos</h2>
            <p>
              Spartacus Gym es el responsable del tratamiento de los datos personales de sus socios y de quienes nos contactan, de
              acuerdo con la Ley 1581 de 2012, el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015) y las demás normas que los
              modifiquen.
            </p>
            {(site.direccion || site.whatsapp) && (
              <ul className="mt-3">
                {site.direccion && (
                  <li>
                    <strong>Dirección:</strong> {site.direccion}
                  </li>
                )}
                {site.whatsapp && (
                  <li>
                    <strong>WhatsApp:</strong> {site.whatsapp}
                  </li>
                )}
              </ul>
            )}
          </section>

          <section>
            <h2>2. Qué datos recogemos</h2>
            <ul>
              <li>
                <strong>Identificación y contacto:</strong> nombre, número de documento y número de celular.
              </li>
              <li>
                <strong>Datos de salud (sensibles):</strong> grupo sanguíneo (RH), EPS, edad y peso. Son datos sensibles: no estás
                obligado a entregarlos ni a autorizar su tratamiento, y no condicionamos el servicio a ello.
              </li>
              <li>
                <strong>Uso del servicio:</strong> plan o membresía, pagos y fechas de pago, y registro de tus ingresos al gimnasio.
              </li>
              <li>
                <strong>Comunicaciones:</strong> los mensajes que te enviamos y la fecha en que lo hicimos.
              </li>
            </ul>
            <p className="mt-3">Este sitio web no recoge datos personales: el contacto ocurre por WhatsApp.</p>
          </section>

          <section>
            <h2>3. Para qué usamos tus datos</h2>
            <ul>
              <li>Registrarte como socio y administrar tu membresía, tus pagos y tus fechas de vencimiento.</li>
              <li>Verificar tu identidad y registrar tu ingreso al gimnasio.</li>
              <li>Enviarte por WhatsApp la bienvenida, recordatorios de pago y avisos sobre tu plan, si lo autorizaste.</li>
              <li>Contactarte si hace tiempo no asistes, para invitarte a volver.</li>
              <li>Conocer datos de salud que ayuden a atenderte de forma segura durante el entrenamiento, si decides entregarlos.</li>
              <li>Cumplir obligaciones legales y atender requerimientos de las autoridades.</li>
            </ul>
            <p className="mt-3">No vendemos tus datos ni los usamos para fines distintos a los aquí descritos.</p>
          </section>

          <section>
            <h2>4. Tu autorización</h2>
            <p>
              Tratamos tus datos solo con tu autorización previa, expresa e informada, que te pedimos al inscribirte. La autorización
              para recibir mensajes por WhatsApp es independiente: si no la das, no te enviamos mensajes automáticos. Puedes
              revocarla en cualquier momento por los canales de esta política.
            </p>
          </section>

          <section>
            <h2>5. Tus derechos</h2>
            <p className="mb-3">Como titular de los datos tienes derecho a:</p>
            <ul>
              {RIGHTS.map((right) => (
                <li key={right}>{right}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2>6. Cómo ejercer tus derechos</h2>
            <p>
              Escríbenos por WhatsApp o acércate a recepción, indicando tu nombre completo, tu documento y lo que necesitas (consultar,
              corregir, suprimir o revocar). Respondemos las consultas en un máximo de <strong>10 días hábiles</strong> y los reclamos
              en un máximo de <strong>15 días hábiles</strong>; si necesitamos más tiempo, te avisamos el motivo y la nueva fecha, sin
              superar los plazos que fija la ley.
            </p>
            {contactHref && (
              <p className="mt-3">
                <a href={contactHref} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">
                  Escribir una consulta por WhatsApp
                </a>
              </p>
            )}
            <p className="mt-3">
              Si consideras que no atendimos bien tu solicitud, puedes presentar una queja ante la Superintendencia de Industria y
              Comercio (www.sic.gov.co).
            </p>
          </section>

          <section>
            <h2>7. Seguridad y proveedores</h2>
            <p>
              Protegemos tus datos con acceso restringido por roles, conexiones cifradas y copias de respaldo. Para operar el servicio
              usamos proveedores tecnológicos que alojan la información y envían las comunicaciones (alojamiento y base de datos en la
              nube y WhatsApp). Algunos pueden tener servidores fuera de Colombia, por lo que tus datos podrían transferirse a otros
              países; en ese caso exigimos niveles de protección adecuados.
            </p>
          </section>

          <section>
            <h2>8. Cuánto tiempo guardamos tus datos</h2>
            <p>
              Mientras seas socio y durante el tiempo necesario para cumplir obligaciones legales, contables o de atención de
              reclamos. Cuando ya no sean necesarios, los suprimimos o los dejamos anonimizados.
            </p>
          </section>

          <section>
            <h2>9. Cambios a esta política</h2>
            <p>
              Si cambiamos esta política de forma sustancial, lo avisaremos por nuestros canales de contacto. La versión vigente
              siempre estará en esta página.
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
