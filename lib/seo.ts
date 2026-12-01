import { SITE } from "./site";

export function localBusinessSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "MotorcycleDealer",
    "@id": `${SITE.url}/#dealer`,
    name: SITE.name,
    alternateName: SITE.nameLatin,
    description: `${SITE.name} — ${SITE.tagline} во ${SITE.city}, ${SITE.country}.`,
    url: SITE.url,
    telephone: SITE.phoneHref.replace("tel:", ""),
    email: SITE.email,
    image: `${SITE.url}/Photos/store-outside.webp`,
    priceRange: "€€",
    currenciesAccepted: "EUR, MKD",
    address: {
      "@type": "PostalAddress",
      streetAddress: "бул. 1-ви Мај 318",
      addressLocality: SITE.city,
      postalCode: "7000",
      addressCountry: "MK",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 41.0311119,
      longitude: 21.3415942,
    },
    hasMap: SITE.mapsUrl,
    areaServed: [
      { "@type": "City", name: "Битола" },
      { "@type": "AdministrativeArea", name: "Пелагониски регион" },
    ],
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "08:30",
        closes: "16:30",
      },
    ],
    sameAs: [SITE.facebook, SITE.instagram],
    brand: [
      { "@type": "Brand", name: "Hamachi" },
      { "@type": "Brand", name: "SYM" },
      { "@type": "Brand", name: "Zontes" },
      { "@type": "Brand", name: "Q" },
      { "@type": "Brand", name: "SFA" },
    ],
  };
}
