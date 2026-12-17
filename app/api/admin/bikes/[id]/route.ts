import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { updateBike, archiveBike, type BikeInput } from "@/lib/motos-admin";
import { CATEGORY_LABELS } from "@/data/motorcycles";

export const runtime = "nodejs";

const CATEGORIES = Object.keys(CATEGORY_LABELS);

type Params = { params: Promise<{ id: string }> };

/** Build a partial patch from only the fields present in the body. */
function sanitizePatch(body: Record<string, unknown>): Partial<BikeInput> {
  const patch: Partial<BikeInput> = {};
  if (typeof body.name === "string") patch.name = body.name.trim();
  if (typeof body.category === "string" && CATEGORIES.includes(body.category))
    patch.category = body.category as BikeInput["category"];
  if (body.year !== undefined) patch.year = Number(body.year) || new Date().getFullYear();
  if (typeof body.shortDesc === "string") patch.shortDesc = body.shortDesc.trim();
  if (typeof body.description === "string") patch.description = body.description.trim();
  if (Array.isArray(body.variants)) {
    patch.variants = body.variants
      .map((v) => ({
        cc: Number((v as { cc?: unknown }).cc),
        price:
          (v as { price?: unknown }).price === "" ||
          (v as { price?: unknown }).price == null
            ? undefined
            : Number((v as { price?: unknown }).price),
      }))
      .filter((v) => Number.isFinite(v.cc) && v.cc > 0);
  }
  if (Array.isArray(body.images)) patch.images = body.images.map(String);
  if (Array.isArray(body.colors)) patch.colors = body.colors as BikeInput["colors"];
  if (Array.isArray(body.features))
    patch.features = body.features.map((f) => String(f).trim()).filter(Boolean);
  if (body.featured !== undefined) patch.featured = Boolean(body.featured);
  if (body.isNew !== undefined) patch.isNew = Boolean(body.isNew);
  return patch;
}

export async function PATCH(req: Request, { params }: Params) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Неважечко барање." }, { status: 403 });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Не сте најавени." }, { status: 401 });
  }
  const { id } = await params;
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Невалидни податоци." }, { status: 400 });
  }
  try {
    const bike = await updateBike(id, sanitizePatch(body));
    return NextResponse.json({ bike });
  } catch (e) {
    console.error("[admin] update bike failed:", e);
    return NextResponse.json({ error: "Зачувувањето не успеа." }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: Params) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Неважечко барање." }, { status: 403 });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Не сте најавени." }, { status: 401 });
  }
  const { id } = await params;
  try {
    await archiveBike(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[admin] archive bike failed:", e);
    return NextResponse.json({ error: "Бришењето не успеа." }, { status: 500 });
  }
}
