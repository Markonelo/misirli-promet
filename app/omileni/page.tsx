import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import FavoritesClient from "@/components/FavoritesClient";
import { getMotorcycles } from "@/lib/motos";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Омилени возила",
  description:
    "Твоите зачувани омилени мотоцикли и автомобили во Мисирли Промет, Битола — спореди ги моделите што ти се допаѓаат на едно место.",
  robots: { index: false, follow: true },
};

export default async function OmileniPage() {
  const motorcycles = await getMotorcycles();
  return (
    <>
      <PageHero
        kicker="Твојата листа"
        title="Омилени"
        subtitle="Возилата што ги зачува на едно место — спореди и одлучи без брзање."
      />
      <FavoritesClient motorcycles={motorcycles} />
    </>
  );
}
