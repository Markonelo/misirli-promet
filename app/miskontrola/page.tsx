import type { Metadata } from "next";
import { isAdmin } from "@/lib/auth";
import { getAdminBikes, getAdminLog } from "@/lib/motos-admin";
import { supabaseConfigured } from "@/lib/supabase/admin";
import LoginForm from "@/components/admin/LoginForm";
import AdminDashboard from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Контрола",
  robots: { index: false, follow: false },
};

export default async function MisKontrolaPage() {
  const authed = await isAdmin();

  if (!authed) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-bg px-5 py-16">
        <LoginForm configured={supabaseConfigured} />
      </main>
    );
  }

  let bikes = [] as Awaited<ReturnType<typeof getAdminBikes>>;
  let log = [] as Awaited<ReturnType<typeof getAdminLog>>;
  let loadError = "";
  try {
    [bikes, log] = await Promise.all([getAdminBikes(), getAdminLog()]);
  } catch (e) {
    console.error("[admin] load bikes failed:", e);
    loadError = "Не можам да ги вчитам возилата од базата.";
  }

  return (
    <main className="min-h-[70vh] bg-bg px-4 pb-16 pt-28 md:px-8 md:pt-32">
      <AdminDashboard initialBikes={bikes} initialLog={log} loadError={loadError} />
    </main>
  );
}
