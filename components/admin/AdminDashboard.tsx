"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Pencil,
  Trash2,
  LogOut,
  ExternalLink,
  Check,
  X,
  Loader2,
  Tag,
} from "lucide-react";
import { CATEGORY_LABELS } from "@/data/motorcycles";
import type { AdminBike } from "@/lib/admin-types";
import BikeForm from "./BikeForm";

export default function AdminDashboard({
  initialBikes,
  loadError,
}: {
  initialBikes: AdminBike[];
  loadError?: string;
}) {
  const router = useRouter();
  const [bikes, setBikes] = useState<AdminBike[]>(initialBikes);
  const [editing, setEditing] = useState<AdminBike | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminBike | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2500);
  }

  function onSaved(bike: AdminBike) {
    setBikes((list) => {
      const exists = list.some((b) => b.id === bike.id);
      return exists ? list.map((b) => (b.id === bike.id ? bike : b)) : [...list, bike];
    });
    setEditing(null);
    flash("Зачувано ✓");
    router.refresh(); // refresh public pages' data cache
  }

  async function doDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/bikes/${confirmDelete.id}`, { method: "DELETE" });
      if (res.ok) {
        setBikes((list) => list.filter((b) => b.id !== confirmDelete.id));
        flash("Избришано ✓");
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        flash(d.error || "Бришењето не успеа.");
      }
    } catch {
      flash("Грешка во врската.");
    } finally {
      setDeleting(false);
      setConfirmDelete(null);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-ink">Контрола на возила</h1>
          <p className="font-body text-sm text-mute">{bikes.length} возила на сајтот</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/motocikli" target="_blank" className="btn-ghost !py-2.5 !px-4 text-sm">
            <ExternalLink size={16} /> Види сајт
          </Link>
          <button onClick={logout} className="btn-ghost !py-2.5 !px-4 text-sm">
            <LogOut size={16} /> Одјави се
          </button>
          <button onClick={() => setEditing("new")} className="btn-primary !py-2.5 !px-4 text-sm">
            <Plus size={16} /> Додади возило
          </button>
        </div>
      </div>

      {notice && (
        <div className="mb-4 rounded-xl border border-blue/40 bg-blue/10 px-4 py-2.5 font-body text-sm text-blue-light">
          {notice}
        </div>
      )}
      {loadError && (
        <div className="mb-4 rounded-xl border border-red/40 bg-red/10 px-4 py-2.5 font-body text-sm text-red-light">
          {loadError}
        </div>
      )}

      {/* Bike list */}
      <div className="space-y-3">
        {bikes.map((bike) => (
          <BikeRow
            key={bike.id}
            bike={bike}
            onEdit={() => setEditing(bike)}
            onDelete={() => setConfirmDelete(bike)}
            onQuickSaved={onSaved}
          />
        ))}
        {!bikes.length && !loadError && (
          <p className="rounded-xl border border-line bg-surface px-4 py-8 text-center font-body text-mute">
            Нема возила. Кликни „Додади возило“.
          </p>
        )}
      </div>

      {/* Add / Edit modal */}
      {editing && (
        <BikeForm
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !deleting && setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-[1.25rem] border border-line bg-surface p-6 text-center shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red/15 text-red">
              <Trash2 size={22} />
            </span>
            <h3 className="font-heading text-lg font-bold text-ink">Избриши возило?</h3>
            <p className="mt-1 font-body text-sm text-mute">
              „{confirmDelete.name}“ ќе се тргне од сајтот. Може да се врати од базата ако затреба.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button onClick={() => setConfirmDelete(null)} className="btn-ghost" disabled={deleting}>
                Откажи
              </button>
              <button onClick={doDelete} className="btn-primary" disabled={deleting}>
                {deleting ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={16} />}
                Избриши
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── One bike row with inline quick price edit ── */
function BikeRow({
  bike,
  onEdit,
  onDelete,
  onQuickSaved,
}: {
  bike: AdminBike;
  onEdit: () => void;
  onDelete: () => void;
  onQuickSaved: (b: AdminBike) => void;
}) {
  const [editingPrice, setEditingPrice] = useState(false);
  const [prices, setPrices] = useState<string[]>(
    bike.variants.map((v) => (v.price != null ? String(v.price) : ""))
  );
  const [saving, setSaving] = useState(false);

  async function savePrices() {
    setSaving(true);
    const variants = bike.variants.map((v, i) => ({
      cc: v.cc,
      price: prices[i] === "" ? undefined : Number(prices[i]),
    }));
    try {
      const res = await fetch(`/api/admin/bikes/${bike.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variants }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.bike) {
        onQuickSaved(data.bike);
        setEditingPrice(false);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 pr-4">
      {/* Thumb */}
      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-bg">
        {bike.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={bike.images[0]} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-mute">
            <Tag size={18} />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-heading text-base font-bold text-ink">{bike.name}</h3>
          {bike.isNew && (
            <span className="rounded bg-red/15 px-1.5 py-0.5 font-heading text-[9px] font-bold text-red-light">
              НОВО
            </span>
          )}
        </div>
        <p className="font-body text-xs text-mute">
          {CATEGORY_LABELS[bike.category]} · {bike.year}
        </p>

        {editingPrice ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {bike.variants.map((v, i) => (
              <div key={i} className="flex items-center gap-1">
                <span className="font-body text-xs text-mute">{v.cc}cc</span>
                <input
                  type="number"
                  value={prices[i]}
                  onChange={(e) =>
                    setPrices((p) => p.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  className="w-24 rounded-lg border border-line bg-bg px-2 py-1 font-body text-sm text-ink outline-none focus:border-blue"
                  placeholder="€"
                />
              </div>
            ))}
            <button
              onClick={savePrices}
              disabled={saving}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue text-white hover:bg-blue-mid"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            </button>
            <button
              onClick={() => setEditingPrice(false)}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-mute hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setEditingPrice(true)}
            className="group mt-1 inline-flex items-center gap-1.5 font-body text-sm text-ink-soft hover:text-blue-light"
            title="Промени цена"
          >
            <span>
              {bike.variants
                .map((v) => (v.price != null ? `${v.cc}cc — ${v.price.toLocaleString("mk-MK")} €` : `${v.cc}cc`))
                .join("  ·  ") || "Без цена"}
            </span>
            <Pencil size={12} className="opacity-50 group-hover:opacity-100" />
          </button>
        )}
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          onClick={onEdit}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 font-heading text-xs font-bold text-ink transition-colors hover:border-blue hover:text-blue-light"
        >
          <Pencil size={14} /> Уреди
        </button>
        <button
          onClick={onDelete}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-mute transition-colors hover:border-red hover:text-red"
          aria-label="Избриши"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
