import type { Metadata } from "next";
import { AboutSection } from "@/features/site/components/about-section";
import { ContactSection } from "@/features/site/components/contact-section";
import { Hero } from "@/features/site/components/hero";
import { LocationSection } from "@/features/site/components/location-section";
import { PlansSection } from "@/features/site/components/plans-section";
import { SiteFooter } from "@/features/site/components/site-footer";
import { SiteHeader, type SiteNavLink } from "@/features/site/components/site-header";
import { WhatsappFloat } from "@/features/site/components/whatsapp-float";
import { ENROLL_MESSAGE, whatsappLink } from "@/features/site/domain/whatsapp";
import { getPublicSite } from "@/features/site/server/queries";
import { siteUrl } from "@/shared/lib/site-url";

/**
 * Prerendered and refreshed at most once a minute; saving plans or the site content in the panel revalidates it
 * on the spot (revalidatePath("/")).
 */
export const revalidate = 60;

const TITLE = "Spartacus Gym · Planes, horario y WhatsApp";

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await getPublicSite();
  const description = `${site.eslogan} Conoce los planes de Spartacus Gym y escríbenos por WhatsApp para inscribirte.`;
  const image = { url: "/brand/spartacus-og.png", width: 1200, height: 630, alt: "Spartacus Gym" };

  return {
    title: { absolute: TITLE },
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", locale: "es_CO", siteName: "Spartacus Gym", title: TITLE, description, url: "/", images: [image] },
    twitter: { card: "summary_large_image", title: TITLE, description, images: [image.url] },
  };
}

export default async function HomePage() {
  const { site, plans } = await getPublicSite();

  const enrollHref = whatsappLink(site.whatsapp, ENROLL_MESSAGE);
  const contactHref = whatsappLink(site.whatsapp);
  const hasLocation = Boolean(site.horario || site.direccion || site.mapa_url);
  const hasContact = Boolean(contactHref || site.instagram || site.facebook);

  // Only sections that render get a link, so the menu never points at a missing anchor.
  const navLinks: SiteNavLink[] = [
    { href: "#nosotros", label: "Nosotros" },
    ...(plans.length > 0 ? [{ href: "#planes", label: "Planes" }] : []),
    ...(hasLocation ? [{ href: "#ubicacion", label: "Horario y ubicación" }] : []),
    ...(hasContact ? [{ href: "#contacto", label: "Contacto" }] : []),
  ];

  // Local-business data only once there is an address to describe.
  const jsonLd = site.direccion
    ? {
        "@context": "https://schema.org",
        "@type": "ExerciseGym",
        name: "Spartacus Gym",
        url: siteUrl().toString(),
        image: new URL("/brand/spartacus-og.png", siteUrl()).toString(),
        description: site.sobre_nosotros,
        ...(site.whatsapp && { telephone: site.whatsapp }),
        address: { "@type": "PostalAddress", streetAddress: site.direccion, addressCountry: "CO" },
        ...(site.mapa_url && { hasMap: site.mapa_url }),
        sameAs: [site.instagram, site.facebook].filter(Boolean),
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          // Escaping "<" keeps admin-written text from closing the script tag.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <SiteHeader links={navLinks} enrollHref={enrollHref} />
      <Hero slogan={site.eslogan} enrollHref={enrollHref} showPlansLink={plans.length > 0} />
      <main>
        <AboutSection text={site.sobre_nosotros} />
        <PlansSection plans={plans} whatsapp={site.whatsapp} />
        {hasLocation && <LocationSection schedule={site.horario} address={site.direccion} mapUrl={site.mapa_url} />}
        {hasContact && <ContactSection whatsappHref={contactHref} instagram={site.instagram} facebook={site.facebook} />}
      </main>
      <SiteFooter />
      {enrollHref && <WhatsappFloat href={enrollHref} />}
    </>
  );
}
