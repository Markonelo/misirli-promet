// One-off migration: copy the existing motorcycles from data/motorcycles.ts
// into the Supabase `motorcycles` table, and ensure the public photo bucket
// exists. Idempotent (upsert on slug) — safe to re-run.
//
//   npx tsx scripts/migrate-to-supabase.ts
//
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { motorcycles } from "../data/motorcycles";

// --- load .env.local manually (no dependency on dotenv) ---
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const secret = process.env.SUPABASE_SECRET_KEY!;
if (!url || !secret) throw new Error("Missing Supabase env vars");

const db = createClient(url, secret, { auth: { persistSession: false } });

async function main() {
  // 1) public photo bucket
  const { data: buckets } = await db.storage.listBuckets();
  if (!buckets?.some((b) => b.name === "moto")) {
    const { error } = await db.storage.createBucket("moto", { public: true });
    if (error) throw error;
    console.log("✓ created public storage bucket 'moto'");
  } else {
    console.log("• bucket 'moto' already exists");
  }

  // 2) bikes → rows
  const rows = motorcycles.map((m, i) => ({
    slug: m.slug,
    name: m.name,
    category: m.category,
    year: m.year,
    short_desc: m.shortDesc,
    description: m.description,
    variants: m.variants,
    images: m.images,
    colors: m.colors ?? [],
    features: m.features,
    featured: m.featured ?? false,
    is_new: m.isNew ?? false,
    archived: false,
    sort_order: i,
  }));

  const { error, count } = await db
    .from("motorcycles")
    .upsert(rows, { onConflict: "slug", count: "exact" });
  if (error) throw error;

  console.log(`✓ upserted ${rows.length} motorcycles into Supabase`);
  const { count: total } = await db
    .from("motorcycles")
    .select("*", { count: "exact", head: true });
  console.log(`• table now holds ${total} rows`);
}

main().catch((e) => {
  console.error("Migration failed:", e.message ?? e);
  process.exit(1);
});
