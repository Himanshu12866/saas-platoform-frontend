"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

import Sidebar from "@/components/layout/Sidebar";

import { useAuthStore } from "@/store/authStore";
import { useWorkspaceStore } from "@/store/workspaceStore";

export default function DashboardLayout({ children }) {
  const router = useRouter();

  const authStatus = useAuthStore(
    (state) => state.status
  );

  const userId = useAuthStore(
    (state) => state.user?.id
  );

  const status = useWorkspaceStore(
    (state) => state.status
  );

  const ownerId = useWorkspaceStore(
    (state) => state.ownerId
  );

  const error = useWorkspaceStore(
    (state) => state.error
  );

  const fetchWorkspaces = useWorkspaceStore(
    (state) => state.fetchWorkspaces
  );

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace("/login");
    }
  }, [authStatus, router]);

  useEffect(() => {
    if (authStatus === "authenticated" && userId) {
      fetchWorkspaces(userId);
    }
  }, [authStatus, userId, fetchWorkspaces]);

  if (authStatus !== "authenticated") {
    return null;
  }

  if (
    ownerId !== userId ||
    status === "loading" ||
    status === "idle"
  ) {
    return (
      <div className="min-h-screen bg-slate-950 text-white
        flex flex-col items-center justify-center gap-3">

        <LoaderCircle
          size={32}
          className="animate-spin text-indigo-400"
        />

        <p className="text-slate-400">
          Loading your workspaces...
        </p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="min-h-screen bg-slate-950 text-white
        flex flex-col items-center justify-center gap-4">

        <p>{error}</p>

        <button
          onClick={() => fetchWorkspaces(userId)}
          className="px-5 py-2 bg-indigo-600
            rounded-lg cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950
      text-white flex flex-col lg:flex-row">

      <Sidebar />

      <main className="flex-1 min-w-0">
        <header className="px-6 py-5 border-b
          border-slate-800 bg-slate-950">

          <p className="text-sm text-slate-400">
            WorkForge / Workspace
          </p>
        </header>

        <section className="p-5 sm:p-8 lg:p-10">
          {children}
        </section>
      </main>
    </div>
  );
}