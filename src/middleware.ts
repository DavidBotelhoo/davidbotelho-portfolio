import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing, type Locale } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

// Same cookie next-intl uses to remember the visitor's language. If it's
// missing, this is the visitor's first time on the site.
const LOCALE_COOKIE = "NEXT_LOCALE";
const ONE_YEAR = 60 * 60 * 24 * 365;

// Crawlers and link-preview bots must always get the exact page they asked
// for, otherwise /en and /es would never be indexed or previewed correctly.
const BOT_USER_AGENT =
  /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|whatsapp|embedly|lighthouse|headless|preview/i;

export default function middleware(request: NextRequest) {
  return redirectToDeviceLocale(request) ?? handleI18nRouting(request);
}

/**
 * On a visitor's first page load, sends them to the version of the site in
 * their device's language, even if the link they opened was for another
 * language. The cookie set here (and kept in sync by next-intl afterwards)
 * means this happens only once: from then on the language switcher is in
 * charge, as before.
 */
function redirectToDeviceLocale(request: NextRequest) {
  const isFirstVisit = !request.cookies.has(LOCALE_COOKIE);
  // Client-side navigations and prefetches (fetch requests, mode "cors") come
  // from someone already browsing the site, so only full page loads count.
  // Next.js strips its own RSC headers before middleware runs, so rely on the
  // browser's Sec-Fetch-Mode instead (absent on old browsers and in curl).
  const fetchMode = request.headers.get("sec-fetch-mode");
  const isPageLoad =
    request.method === "GET" && (!fetchMode || fetchMode === "navigate");
  const isBot = BOT_USER_AGENT.test(request.headers.get("user-agent") ?? "");
  if (!isFirstVisit || !isPageLoad || isBot) return;

  const deviceLocale = preferredLocale(request.headers.get("accept-language"));
  const { locale, rest } = splitLocale(request.nextUrl.pathname);
  if (!deviceLocale || deviceLocale === locale) return;

  const url = request.nextUrl.clone();
  url.pathname = localizedPath(deviceLocale, rest);
  const response = NextResponse.redirect(url);
  response.cookies.set(LOCALE_COOKIE, deviceLocale, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
  });
  return response;
}

function isLocale(value: string): value is Locale {
  return (routing.locales as readonly string[]).includes(value);
}

/**
 * Best supported locale from the Accept-Language header, honouring the order
 * of preference set on the device, e.g. "es-AR,es;q=0.9,en;q=0.8" → "es" and
 * "fr-FR,fr;q=0.9,en;q=0.8" → "en". Undefined when none is supported.
 */
function preferredLocale(acceptLanguage: string | null): Locale | undefined {
  if (!acceptLanguage) return undefined;

  return acceptLanguage
    .split(",")
    .map((entry) => {
      const [tag, ...params] = entry.trim().split(";");
      const quality = params.find((p) => p.trim().startsWith("q="));
      return {
        language: tag.trim().split("-")[0].toLowerCase(),
        q: quality ? Number(quality.trim().slice(2)) : 1,
      };
    })
    .filter(({ q }) => q > 0)
    .sort((a, b) => b.q - a.q)
    .map(({ language }) => language)
    .find(isLocale);
}

/** "/en/foo" → { locale: "en", rest: "/foo" }; "/" → { locale: "pt", rest: "/" } */
function splitLocale(pathname: string): { locale: Locale; rest: string } {
  const [, first, ...segments] = pathname.split("/");
  if (isLocale(first)) {
    return { locale: first, rest: `/${segments.join("/")}` };
  }
  return { locale: routing.defaultLocale, rest: pathname };
}

/** Inverse of splitLocale, following the "as-needed" prefix (pt has none). */
function localizedPath(locale: Locale, rest: string): string {
  if (locale === routing.defaultLocale) return rest;
  return rest === "/" ? `/${locale}` : `/${locale}${rest}`;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
