import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import type { Variant, MotoColor, MotoCategory } from "@/data/motorcycles";
import type { AdminBike, BikeInput, LogAction, LogEntry } from "./admin-types";

export type { AdminBike, BikeInput, LogAction, LogEntry };

function rowToAdminBike(r: Record<string, unknown>): AdminBike {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name ?? ""),
    category: r.category as MotoCategory,
    year: Number(r.year ?? new Date().getFullYear()),
    shortDesc: String(r.short_desc ?? ""),
    description: String(r.description ?? ""),
    variants: (r.variants as Variant[]) ?? [],
    images: (r.images as string[]) ?? [],
    colors: (r.colors as MotoColor[]) ?? [],
    features: (r.features as string[]) ?? [],
    featured: Boolean(r.featured),
    isNew: Boolean(r.is_new),
    sortOrder: Number(r.sort_order ?? 0),
  };
}

function inputToRow(input: Partial<BikeInput>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (input.name !== undefined) row.name = input.name;
  if (input.category !== undefined) row.category = input.category;
  if (input.year !== undefined) row.year = input.year;
  if (input.shortDesc !== undefined) row.short_desc = input.shortDesc;
  if (input.description !== undefined) row.description = input.description;
  if (input.variants !== undefined) row.variants = input.variants;
  if (input.images !== undefined) row.images = input.images;
  if (input.colors !== undefined) row.colors = input.colors;
  if (input.features !== undefined) row.features = input.features;
  if (input.featured !== undefined) row.featured = input.featured;
  if (input.isNew !== undefined) row.is_new = input.isNew;
  if (input.sortOrder !== undefined) row.sort_order = input.sortOrder;
  return row;
}

function db() {
  if (!supabaseAdmin) throw new Error("Supabase не е конфигуриран.");
  return supabaseAdmin;
}

/** Turn a name into a URL-safe latin slug (bike names are latin: brand + model). */
function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "moto"
  );
}

async function uniqueSlug(base: string): Promise<string> {
  const { data } = await db().from("motorcycles").select("slug");
  const taken = new Set((data ?? []).map((r: { slug: string }) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** All non-archived bikes for the dashboard, in display order. */
export async function getAdminBikes(): Promise<AdminBike[]> {
  const { data, error } = await db()
    .from("motorcycles")
    .select("*")
    .eq("archived", false)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(rowToAdminBike);
}

export async function createBike(input: BikeInput): Promise<AdminBike> {
  const slug = await uniqueSlug(slugify(input.name));
  // Place new bikes at the end.
  const { data: last } = await db()
    .from("motorcycles")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  const sortOrder = (last?.[0]?.sort_order ?? 0) + 1;

  const { data, error } = await db()
    .from("motorcycles")
    .insert({ ...inputToRow(input), slug, sort_order: sortOrder, archived: false })
    .select("*")
    .single();
  if (error) throw error;
  const bike = rowToAdminBike(data);
  await logAction("create", bike.slug, bike.name);
  return bike;
}

export async function updateBike(
  id: string,
  patch: Partial<BikeInput>
): Promise<AdminBike> {
  const { data, error } = await db()
    .from("motorcycles")
    .update(inputToRow(patch))
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  const bike = rowToAdminBike(data);
  await logAction("update", bike.slug, bike.name);
  return bike;
}

/** Soft delete — keeps the row so it is recoverable from Supabase. */
export async function archiveBike(id: string): Promise<void> {
  const { data: existing } = await db()
    .from("motorcycles")
    .select("slug, name")
    .eq("id", id)
    .maybeSingle();
  const { error } = await db()
    .from("motorcycles")
    .update({ archived: true })
    .eq("id", id);
  if (error) throw error;
  await logAction("delete", existing?.slug ?? "", existing?.name ?? "");
}

/* ── Change history (admin_log) ──────────────────────────────────────────── */

/** Append an entry to the change log. Never throws — logging must not break
 *  the edit it is recording (e.g. if the table hasn't been created yet). */
async function logAction(action: LogAction, slug: string, name: string): Promise<void> {
  if (!supabaseAdmin) return;
  try {
    await supabaseAdmin.from("admin_log").insert({ action, bike_slug: slug, bike_name: name });
  } catch {
    /* ignore */
  }
}

/** Most recent changes, newest first. Returns [] if the log isn't set up. */
export async function getAdminLog(limit = 25): Promise<LogEntry[]> {
  if (!supabaseAdmin) return [];
  try {
    const { data } = await supabaseAdmin
      .from("admin_log")
      .select("*")
      .order("at", { ascending: false })
      .limit(limit);
    return (data ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      action: r.action as LogAction,
      bikeName: String(r.bike_name ?? ""),
      at: String(r.at),
    }));
  } catch {
    return [];
  }
}
