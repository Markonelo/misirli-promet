import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { createBike, type BikeInput } from "@/lib/motos-admin";
import { CATEGORY_LABELS } from "@/data/motorcycles";

export const runtime = "nodejs";

const CATEGORIES = Object.keys(CATEGORY_LABELS);

function sanitize(body: Record<string, unknown>): BikeInput | null {
  const name = String(body.name ?? "").trim();
  const category = String(body.category ?? "");
  if (!name || !CATEGORIES.includes(category)) return null;

  const variants = Array.isArray(body.variants)
    ? body.variants
        .map((v) => ({
          cc: Number((v as { cc?: unknown }).cc),
          price:
            (v as { price?: unknown }).price === "" ||
            (v as { price?: unknown }).price == null
              ? undefined
              : Number((v as { price?: unknown }).price),
        }))
        .filter((v) => Number.isFinite(v.cc) && v.cc > 0)
    : [];

  return {
    name,
    category: category as BikeInput["category"],
    year: Number(body.year) || new Date().getFullYear(),
    shortDesc: String(body.shortDesc ?? "").trim(),
    description: String(body.description ?? "").trim(),
    variants,
    images: Array.isArray(body.images) ? body.images.map(String) : [],
    colors: Array.isArray(body.colors) ? (body.colors as BikeInput["colors"]) : [],
    features: Array.isArray(body.features)
      ? body.features.map((f) => String(f).trim()).filter(Boolean)
      : [],
    featured: Boolean(body.featured),
    isNew: Boolean(body.isNew),
  };
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Неважечко барање." }, { status: 403 });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Не сте најавени." }, { status: 401 });
  }
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Невалидни податоци." }, { status: 400 });
  }
  const input = sanitize(body);
  if (!input) {
    return NextResponse.json(
      { error: "Внеси име и валидна категорија." },
      { status: 400 }
    );
  }
  try {
    const bike = await createBike(input);
    return NextResponse.json({ bike });
  } catch (e) {
    console.error("[admin] create bike failed:", e);
    return NextResponse.json({ error: "Зачувувањето не успеа." }, { status: 500 });
  }
}
