"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

export default function DashboardLayout({ children }) {
  const router = useRouter();

  const status = useAuthStore(
    (state) => state.status
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status !== "authenticated") {
    return null;
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      {children}
    </main>
  );
}