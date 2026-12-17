import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import {
  motorcycles as STATIC_FALLBACK,
  type Motorcycle,
  type MotoCategory,
  type Variant,
  type MotoColor,
} from "@/data/motorcycles";

// Shape of a row in the Supabase `motorcycles` table.
type Row = {
  slug: string;
  name: string;
  category: MotoCategory;
  year: number;
  short_desc: string;
  description: string;
  variants: Variant[];
  images: string[];
  colors: MotoColor[];
  features: string[];
  featured: boolean;
  is_new: boolean;
};

function rowToMoto(r: Row): Motorcycle {
  return {
    slug: r.slug,
    name: r.name,
    category: r.category,
    year: r.year,
    shortDesc: r.short_desc,
    description: r.description,
    variants: r.variants ?? [],
    images: r.images ?? [],
    colors: r.colors?.length ? r.colors : undefined,
    features: r.features ?? [],
    featured: r.featured,
    isNew: r.is_new,
  };
}

/**
 * All live (non-archived) motorcycles, ordered. Reads from Supabase; if that
 * ever fails, falls back to the bundled static catalogue so the site never
 * goes blank.
 */
export async function getMotorcycles(): Promise<Motorcycle[]> {
  if (!supabaseAdmin) return STATIC_FALLBACK; // not configured on this target yet
  try {
    const { data, error } = await supabaseAdmin
      .from("motorcycles")
      .select("*")
      .eq("archived", false)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw error;
    if (!data?.length) return STATIC_FALLBACK;
    return (data as Row[]).map(rowToMoto);
  } catch (e) {
    console.error("[motos] getMotorcycles fell back to static catalogue:", e);
    return STATIC_FALLBACK;
  }
}

export async function getMotorcycleBySlug(
  slug: string
): Promise<Motorcycle | undefined> {
  const all = await getMotorcycles();
  return all.find((m) => m.slug === slug);
}
