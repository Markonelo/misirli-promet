"use client";
import { useState, useRef, useEffect } from "react";
import { X, Plus, Trash2, Loader2, Upload, GripVertical } from "lucide-react";
import { CATEGORY_LABELS, type MotoCategory } from "@/data/motorcycles";
import type { AdminBike } from "@/lib/admin-types";

/** Textarea that grows to fit its content — no inner scrollbar, so the wheel
 *  always scrolls the form, never a tiny nested box. */
function AutoTextarea({
  value,
  onChange,
  className = "",
  placeholder,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  className?: string;
  placeholder?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value]);
  return (
    <textarea
      ref={ref}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={3}
      className={`resize-none overflow-hidden ${className}`}
    />
  );
}

const CATEGORY_ENTRIES = Object.entries(CATEGORY_LABELS) as [MotoCategory, string][];

type VariantRow = { cc: string; price: string };

/** Downscale + convert an image to webp in the browser before upload. */
async function toWebp(file: File): Promise<File> {
  const img = await createImageBitmap(file);
  const maxW = 1600;
  const scale = Math.min(1, maxW / img.width);
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((res) =>
    canvas.toBlob((b) => res(b), "image/webp", 0.85)
  );
  if (!blob) return file;
  return new File([blob], "photo.webp", { type: "image/webp" });
}

export default function BikeForm({
  initial,
  onClose,
  onSaved,
  onSaving,
}: {
  initial?: AdminBike;
  onClose: () => void;
  onSaved: (bike: AdminBike) => void;
  onSaving?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<MotoCategory>(initial?.category ?? "naked");
  const [year, setYear] = useState(String(initial?.year ?? new Date().getFullYear()));
  const [shortDesc, setShortDesc] = useState(initial?.shortDesc ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [variants, setVariants] = useState<VariantRow[]>(
    initial?.variants?.length
      ? initial.variants.map((v) => ({ cc: String(v.cc), price: v.price != null ? String(v.price) : "" }))
      : [{ cc: "", price: "" }]
  );
  const [features, setFeatures] = useState((initial?.features ?? []).join("\n"));
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [isNew, setIsNew] = useState(initial?.isNew ?? false);
  const [featured, setFeatured] = useState(initial?.featured ?? false);

  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const setVariant = (i: number, patch: Partial<VariantRow>) =>
    setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const addVariant = () => setVariants((vs) => [...vs, { cc: "", price: "" }]);
  const removeVariant = (i: number) =>
    setVariants((vs) => (vs.length > 1 ? vs.filter((_, j) => j !== i) : vs));

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        const webp = await toWebp(file);
        const fd = new FormData();
        fd.append("file", webp);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.url) {
          setImages((im) => [...im, data.url]);
        } else {
          setError(data.error || "Прикачувањето на сликата не успеа.");
        }
      }
    } catch {
      setError("Грешка при прикачување.");
    } finally {
      setUploading(false);
    }
  }

  const removeImage = (url: string) => setImages((im) => im.filter((u) => u !== url));
  const moveImageFirst = (url: string) =>
    setImages((im) => [url, ...im.filter((u) => u !== url)]);

  async function save() {
    if (busy) return;
    if (!name.trim()) {
      setError("Внеси име на возилото.");
      return;
    }
    const cleanVariants = variants
      .map((v) => ({ cc: Number(v.cc), price: v.price === "" ? undefined : Number(v.price) }))
      .filter((v) => Number.isFinite(v.cc) && v.cc > 0);
    if (!cleanVariants.length) {
      setError("Внеси барем една верзија (кубикажа).");
      return;
    }
    setBusy(true);
    setError("");
    onSaving?.();
    const payload = {
      name: name.trim(),
      category,
      year: Number(year) || new Date().getFullYear(),
      shortDesc: shortDesc.trim(),
      description: description.trim(),
      variants: cleanVariants,
      features: features.split("\n").map((f) => f.trim()).filter(Boolean),
      images,
      isNew,
      featured,
    };
    try {
      const url = initial ? `/api/admin/bikes/${initial.id}` : "/api/admin/bikes";
      const res = await fetch(url, {
        method: initial ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.bike) {
        onSaved(data.bike);
      } else {
        setError(data.error || "Зачувувањето не успеа.");
      }
    } catch {
      setError("Грешка во врската.");
    } finally {
      setBusy(false);
    }
  }

  const fieldCls =
    "w-full rounded-xl border border-line bg-bg px-4 py-2.5 font-body text-ink outline-none transition-colors focus:border-blue";
  const labelCls =
    "mb-1.5 block font-heading text-[11px] font-bold uppercase tracking-wider text-mute";

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.5rem] border border-line bg-surface shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-heading text-lg font-bold text-ink">
            {initial ? "Уреди возило" : "Додади ново возило"}
          </h2>
          <button onClick={onClose} className="text-mute transition-colors hover:text-ink">
            <X size={22} />
          </button>
        </div>

        <div
          data-lenis-prevent
          className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5"
        >
          {/* Name */}
          <div>
            <label className={labelCls}>Име (започни со брендот)</label>
            <input
              className={fieldCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="пр. Hamachi Tekken 125"
            />
            <p className="mt-1 font-body text-[11px] text-mute">
              Првиот збор се користи како бренд во филтрите.
            </p>
          </div>

          {/* Category + year */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Категорија</label>
              <select
                className={fieldCls}
                value={category}
                onChange={(e) => setCategory(e.target.value as MotoCategory)}
              >
                {CATEGORY_ENTRIES.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Година</label>
              <input
                type="number"
                className={fieldCls}
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>
          </div>

          {/* Variants */}
          <div>
            <label className={labelCls}>Верзии и цени</label>
            <div className="space-y-2">
              {variants.map((v, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      className={fieldCls}
                      value={v.cc}
                      onChange={(e) => setVariant(i, { cc: e.target.value })}
                      placeholder="Кубикажа"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-body text-xs text-mute">
                      cc
                    </span>
                  </div>
                  <div className="relative flex-1">
                    <input
                      type="number"
                      className={fieldCls}
                      value={v.price}
                      onChange={(e) => setVariant(i, { price: e.target.value })}
                      placeholder="Цена (опц.)"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-body text-xs text-mute">
                      €
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeVariant(i)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-mute transition-colors hover:border-red hover:text-red"
                    aria-label="Избриши верзија"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={addVariant}
              className="mt-2 inline-flex items-center gap-1.5 font-heading text-xs font-bold text-blue-light hover:text-blue"
            >
              <Plus size={14} /> Додади верзија
            </button>
          </div>

          {/* Short desc */}
          <div>
            <label className={labelCls}>Краток опис</label>
            <input
              className={fieldCls}
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              placeholder="Една реченица што се прикажува на картичката."
            />
          </div>

          {/* Description */}
          <div>
            <label className={labelCls}>Целосен опис</label>
            <AutoTextarea
              className={`${fieldCls} min-h-[90px]`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Features */}
          <div>
            <label className={labelCls}>Спецификации (една по ред)</label>
            <AutoTextarea
              className={`${fieldCls} min-h-[90px]`}
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              placeholder={"4-тактен мотор\nABS кочници\nLED светла"}
            />
          </div>

          {/* Images */}
          <div>
            <label className={labelCls}>Слики</label>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {images.map((url, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <div key={url} className="group relative aspect-square overflow-hidden rounded-xl border border-line bg-bg">
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  {i === 0 && (
                    <span className="absolute left-1 top-1 rounded bg-blue px-1.5 py-0.5 font-heading text-[9px] font-bold text-white">
                      ГЛАВНА
                    </span>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center gap-1 bg-black/55 opacity-0 transition-opacity group-hover:opacity-100">
                    {i !== 0 && (
                      <button
                        type="button"
                        onClick={() => moveImageFirst(url)}
                        className="rounded-md bg-white/15 p-1.5 text-white hover:bg-white/25"
                        title="Направи главна"
                      >
                        <GripVertical size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(url)}
                      className="rounded-md bg-red/80 p-1.5 text-white hover:bg-red"
                      title="Избриши слика"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-bg text-mute transition-colors hover:border-blue hover:text-blue">
                {uploading ? (
                  <Loader2 size={20} className="animate-spin" />
                ) : (
                  <Upload size={20} />
                )}
                <span className="px-1 text-center font-body text-[10px]">
                  {uploading ? "Се качува…" : "Додади слика"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFiles(e.target.files)}
                />
              </label>
            </div>
          </div>

          {/* Flags */}
          <div className="flex flex-wrap gap-5">
            <label className="flex cursor-pointer items-center gap-2 font-body text-sm text-ink">
              <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="h-4 w-4 accent-red" />
              Означи како „Ново“
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-body text-sm text-ink">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="h-4 w-4 accent-red" />
              Препорачано
            </label>
          </div>

          {error && <p className="font-body text-sm text-red-light">{error}</p>}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-line px-6 py-4">
          <button onClick={onClose} className="btn-ghost">
            Откажи
          </button>
          <button
            onClick={save}
            disabled={busy || uploading}
            className="btn-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : null}
            {busy ? "Се зачувува…" : "Зачувај"}
          </button>
        </div>
      </div>
    </div>
  );
}
