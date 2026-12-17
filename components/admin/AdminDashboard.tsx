"use client";
import { useState, useRef, useMemo, useEffect } from "react";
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
import { History, ChevronDown } from "lucide-react";
import { CATEGORY_LABELS } from "@/data/motorcycles";
import type { AdminBike, LogEntry } from "@/lib/admin-types";
import BikeForm from "./BikeForm";

type ToastKind = "loading" | "success" | "error";
type Toast = { kind: ToastKind; text: string };

const LOG_LABEL: Record<LogEntry["action"], string> = {
  create: "Додадено",
  update: "Изменето",
  delete: "Избришано",
};

function formatLogTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("mk-MK", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "изменето пред 5 сек" → "… 1 мин 10 сек" → "изменето неодамна" after 2 min. */
function changedLabel(ts: number, now: number): string {
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s >= 120) return "изменето неодамна";
  if (s < 60) return `изменето пред ${s} сек`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `изменето пред ${m} мин ${rem} сек`;
}

export default function AdminDashboard({
  initialBikes,
  initialLog = [],
  loadError,
}: {
  initialBikes: AdminBike[];
  initialLog?: LogEntry[];
  loadError?: string;
}) {
  const router = useRouter();
  const [bikes, setBikes] = useState<AdminBike[]>(initialBikes);
  const [editing, setEditing] = useState<AdminBike | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminBike | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showLog, setShowLog] = useState(false);

  // Recently-changed tracking: id -> timestamp. Drives the "move to top" order
  // and the live "изменето пред X" labels.
  const [changedAt, setChangedAt] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());

  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Tick every second while there are recent changes, so the labels count up.
  useEffect(() => {
    if (!Object.keys(changedAt).length) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [changedAt]);

  function showToast(kind: ToastKind, text: string, autoMs?: number) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ kind, text });
    if (autoMs) toastTimer.current = setTimeout(() => setToast(null), autoMs);
  }

  // Changed bikes float to the top (newest change first); the rest keep order.
  const ordered = useMemo(() => {
    const changed = bikes
      .filter((b) => changedAt[b.id] != null)
      .sort((a, b) => (changedAt[b.id] ?? 0) - (changedAt[a.id] ?? 0));
    const rest = bikes.filter((b) => changedAt[b.id] == null);
    return [...changed, ...rest];
  }, [bikes, changedAt]);

  function onSaved(bike: AdminBike) {
    setBikes((list) => {
      const exists = list.some((b) => b.id === bike.id);
      return exists ? list.map((b) => (b.id === bike.id ? bike : b)) : [...list, bike];
    });
    setChangedAt((c) => ({ ...c, [bike.id]: Date.now() }));
    setNow(Date.now());
    setEditing(null);
    showToast("success", "Зачувано ✓", 4000);
    router.refresh(); // re-sync server data (also revalidates the public site)
  }

  async function doDelete() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setDeleting(true);
    showToast("loading", "Се брише…");
    try {
      const res = await fetch(`/api/admin/bikes/${target.id}`, { method: "DELETE" });
      if (res.ok) {
        setBikes((list) => list.filter((b) => b.id !== target.id));
        setChangedAt((c) => {
          const n = { ...c };
          delete n[target.id];
          return n;
        });
        showToast("success", "Избришано ✓", 3500);
        router.refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        showToast("error", d.error || "Бришењето не успеа.", 5000);
      }
    } catch {
      showToast("error", "Грешка во врската.", 5000);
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
      {/* Toast (top-right, dismissible) */}
      {toast && (
        <div
          className={`fixed right-4 top-24 z-[140] flex items-center gap-3 rounded-xl border px-4 py-3 shadow-[0_12px_30px_rgba(0,0,0,0.45)] ${
            toast.kind === "error"
              ? "border-red/40 bg-surface text-red-light"
              : toast.kind === "success"
              ? "border-blue/40 bg-surface text-blue-light"
              : "border-line bg-surface text-ink"
          }`}
        >
          {toast.kind === "loading" && <Loader2 size={18} className="animate-spin" />}
          {toast.kind === "success" && <Check size={18} />}
          {toast.kind === "error" && <X size={18} />}
          <span className="font-body text-sm">{toast.text}</span>
          <button
            onClick={() => setToast(null)}
            className="ml-1 text-mute transition-colors hover:text-ink"
            aria-label="Затвори"
          >
            <X size={16} />
          </button>
        </div>
      )}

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

      {loadError && (
        <div className="mb-4 rounded-xl border border-red/40 bg-red/10 px-4 py-2.5 font-body text-sm text-red-light">
          {loadError}
        </div>
      )}

      {/* Bike list */}
      <div className="space-y-3">
        {ordered.map((bike) => (
          <BikeRow
            key={bike.id}
            bike={bike}
            changed={changedAt[bike.id] != null ? changedLabel(changedAt[bike.id], now) : undefined}
            onEdit={() => setEditing(bike)}
            onDelete={() => setConfirmDelete(bike)}
            onSaved={onSaved}
            onSaving={() => showToast("loading", "Се зачувува…")}
          />
        ))}
        {!bikes.length && !loadError && (
          <p className="rounded-xl border border-line bg-surface px-4 py-8 text-center font-body text-mute">
            Нема возила. Кликни „Додади возило“.
          </p>
        )}
      </div>

      {/* Change history */}
      {initialLog.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => setShowLog((s) => !s)}
            className="flex items-center gap-2 font-heading text-sm font-bold text-mute transition-colors hover:text-ink"
          >
            <History size={16} />
            Историја на промени ({initialLog.length})
            <ChevronDown
              size={16}
              className={`transition-transform ${showLog ? "rotate-180" : ""}`}
            />
          </button>
          {showLog && (
            <ul className="mt-3 space-y-1.5">
              {initialLog.map((e) => (
                <li
                  key={e.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2 font-body text-sm"
                >
                  <span className="min-w-0 truncate">
                    <span
                      className={`font-heading text-xs font-bold ${
                        e.action === "delete"
                          ? "text-red-light"
                          : e.action === "create"
                          ? "text-blue-light"
                          : "text-ink-soft"
                      }`}
                    >
                      {LOG_LABEL[e.action]}
                    </span>
                    <span className="text-ink-soft"> · {e.bikeName || "—"}</span>
                  </span>
                  <span className="shrink-0 text-xs text-mute">{formatLogTime(e.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Add / Edit modal */}
      {editing && (
        <BikeForm
          initial={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
          onSaving={() => showToast("loading", "Се зачувува…")}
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
  changed,
  onEdit,
  onDelete,
  onSaved,
  onSaving,
}: {
  bike: AdminBike;
  changed?: string;
  onEdit: () => void;
  onDelete: () => void;
  onSaved: (b: AdminBike) => void;
  onSaving: () => void;
}) {
  const [editingPrice, setEditingPrice] = useState(false);
  const [prices, setPrices] = useState<string[]>(
    bike.variants.map((v) => (v.price != null ? String(v.price) : ""))
  );
  const [saving, setSaving] = useState(false);

  async function savePrices() {
    setSaving(true);
    onSaving();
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
        onSaved(data.bike);
        setEditingPrice(false);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`flex items-center gap-4 rounded-2xl border bg-surface p-3 pr-4 transition-colors ${
        changed ? "border-blue/50" : "border-line"
      }`}
    >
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
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-heading text-base font-bold text-ink">{bike.name}</h3>
          {bike.isNew && (
            <span className="rounded bg-red/15 px-1.5 py-0.5 font-heading text-[9px] font-bold text-red-light">
              НОВО
            </span>
          )}
          {changed && (
            <span className="rounded bg-blue/15 px-1.5 py-0.5 font-body text-[10px] font-medium text-blue-light">
              {changed}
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
