"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Loader2 } from "lucide-react";

export default function LoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPassword("");
        router.refresh(); // page re-renders as the dashboard
        return;
      }
      if (typeof data.remaining === "number") {
        setError(`${data.error} Преостануваат ${data.remaining} обид(и).`);
      } else {
        setError(data.error || "Најавата не успеа.");
      }
    } catch {
      setError("Грешка во врската. Пробај повторно.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-sm rounded-[1.5rem] border border-line bg-surface p-7 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
    >
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red/15 text-red">
          <Lock size={20} />
        </span>
        <div>
          <h1 className="font-heading text-xl font-bold text-ink">Контрола</h1>
          <p className="font-body text-xs text-mute">Најава за уредување</p>
        </div>
      </div>

      {!configured && (
        <p className="mb-4 rounded-lg bg-red/10 px-3 py-2 font-body text-xs text-red-light">
          Базата сè уште не е поврзана на овој сервер.
        </p>
      )}

      <label className="mb-1.5 block font-heading text-[11px] font-bold uppercase tracking-wider text-mute">
        Лозинка
      </label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoComplete="current-password"
          className="w-full rounded-xl border border-line bg-bg px-4 py-3 pr-11 font-body text-ink outline-none transition-colors focus:border-blue"
          placeholder="••••••••"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-mute transition-colors hover:text-ink"
          aria-label={show ? "Сокриј лозинка" : "Прикажи лозинка"}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      {error && (
        <p className="mt-3 font-body text-sm text-red-light">{error}</p>
      )}

      <button
        type="submit"
        disabled={busy || !password}
        className="btn-primary mt-5 w-full disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : null}
        {busy ? "Се најавува…" : "Најави се"}
      </button>
    </form>
  );
}
