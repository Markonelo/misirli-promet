import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { sameOrigin } from "@/lib/security";
import { supabaseAdmin, MOTO_BUCKET } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

// Only real raster images. SVG is deliberately excluded — it can carry
// <script>, and the bucket is public, so a stored SVG could run as the site.
const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: Request) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Неважечко барање." }, { status: 403 });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Не сте најавени." }, { status: 401 });
  }
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Складиштето не е конфигурирано." }, { status: 500 });
  }

  let file: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get("file");
    if (f instanceof File) file = f;
  } catch {
    /* ignore */
  }
  if (!file) {
    return NextResponse.json({ error: "Нема слика." }, { status: 400 });
  }
  const ext = ALLOWED[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Дозволени се само JPG, PNG или WebP слики." },
      { status: 400 }
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Сликата е преголема (макс. 8MB)." }, { status: 400 });
  }

  // Name derived from the (whitelisted) MIME type, never the user's filename.
  const path = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  const { error } = await supabaseAdmin.storage
    .from(MOTO_BUCKET)
    .upload(path, bytes, { contentType: file.type, upsert: false });
  if (error) {
    console.error("[admin] upload failed:", error);
    return NextResponse.json({ error: "Прикачувањето не успеа." }, { status: 500 });
  }

  const { data } = supabaseAdmin.storage.from(MOTO_BUCKET).getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
