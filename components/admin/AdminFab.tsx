"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Pencil } from "lucide-react";

/**
 * Floating edit button, visible only to a logged-in admin. The check runs
 * client-side (a quick /api/admin/me call) so public pages stay cacheable and
 * normal visitors never see it.
 */
export default function AdminFab() {
  const [admin, setAdmin] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/me")
      .then((r) => r.json())
      .then((d) => alive && setAdmin(Boolean(d?.admin)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Hide on the control panel itself.
  if (!admin || pathname?.startsWith("/miskontrola")) return null;

  return (
    <Link
      href="/miskontrola"
      className="fixed bottom-5 right-5 z-[90] flex items-center gap-2 rounded-full bg-red px-5 py-3 font-heading text-sm font-bold text-white shadow-[0_10px_30px_rgba(226,35,26,0.45)] transition-transform hover:-translate-y-0.5 hover:bg-red-dark"
    >
      <Pencil size={16} /> Уреди
    </Link>
  );
}
