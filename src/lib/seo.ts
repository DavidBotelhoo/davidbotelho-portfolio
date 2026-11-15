import { routing, type Locale } from "@/i18n/routing";
import { skills, social } from "@/lib/data";

export const SITE_URL = "https://davidbotelho.dev.br";

export const PERSON_NAME = "David Botelho";
export const PERSON_FULL_NAME = "David Frank Botelho";

const OG_LOCALES: Record<Locale, string> = {
  pt: "pt_BR",
  es: "es_ES",
  en: "en_US",
};

/** Path of the home page for a locale ("as-needed" prefix: default locale has none). */
export function localePath(locale: Locale): string {
  return locale === routing.defaultLocale ? "/" : `/${locale}`;
}

export function localeUrl(locale: Locale): string {
  return new URL(localePath(locale), SITE_URL).toString();
}

export function ogLocale(locale: Locale): string {
  return OG_LOCALES[locale];
}

export function alternateLocales(locale: Locale): string[] {
  return routing.locales.filter((l) => l !== locale).map((l) => OG_LOCALES[l]);
}

/** hreflang map: { pt: "/", es: "/es", en: "/en", "x-default": "/" } */
export function languageAlternates(): Record<string, string> {
  return {
    ...Object.fromEntries(routing.locales.map((l) => [l, localePath(l)])),
    "x-default": localePath(routing.defaultLocale),
  };
}

/** schema.org structured data so search engines understand who this page is about. */
export function buildJsonLd({
  locale,
  title,
  description,
  jobTitle,
}: {
  locale: Locale;
  title: string;
  description: string;
  jobTitle: string;
}) {
  const pageUrl = localeUrl(locale);
  const websiteId = `${SITE_URL}/#website`;
  const personId = `${SITE_URL}/#person`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: `${SITE_URL}/`,
        name: PERSON_NAME,
        alternateName: [PERSON_FULL_NAME, "David Botelho Dev", "davidbotelho.dev"],
        inLanguage: routing.locales,
        publisher: { "@id": personId },
      },
      {
        "@type": "ProfilePage",
        "@id": `${pageUrl}#profilepage`,
        url: pageUrl,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { "@id": websiteId },
        about: { "@id": personId },
        mainEntity: { "@id": personId },
      },
      {
        "@type": "Person",
        "@id": personId,
        name: PERSON_NAME,
        alternateName: [PERSON_FULL_NAME, "David Botelho Dev", "davidbotelho.dev"],
        givenName: "David",
        additionalName: "Frank",
        familyName: "Botelho",
        jobTitle,
        description,
        url: `${SITE_URL}/`,
        email: `mailto:${social.email}`,
        address: {
          "@type": "PostalAddress",
          addressLocality: "La Rioja",
          addressCountry: "AR",
        },
        worksFor: { "@type": "Organization", name: "Corelab" },
        alumniOf: {
          "@type": "CollegeOrUniversity",
          name: "Universidad Nacional de La Rioja (UNLaR)",
        },
        knowsAbout: skills.map((s) => s.name),
        knowsLanguage: ["pt", "es", "en"],
        sameAs: [social.githubUrl, social.linkedinUrl, social.instagramUrl],
      },
    ],
  };
}
