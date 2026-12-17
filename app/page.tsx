import Hero from "@/components/Hero";
import BrandsMarquee from "@/components/BrandsMarquee";
import WhatWeOffer from "@/components/WhatWeOffer";
import SearchedMotos from "@/components/SearchedMotos";
import FindYourBike from "@/components/FindYourBike";
import ContactStrip from "@/components/ContactStrip";
import { getMotorcycles } from "@/lib/motos";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const motorcycles = await getMotorcycles();
  return (
    <>
      <Hero motorcycles={motorcycles} />
      <BrandsMarquee />
      <WhatWeOffer />
      <SearchedMotos motorcycles={motorcycles} />
      <FindYourBike />
      <ContactStrip />
    </>
  );
}
