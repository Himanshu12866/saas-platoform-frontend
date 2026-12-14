"use client";

import { useState } from "react";
import {
  Layers,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import toast from "react-hot-toast";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await logout();

      toast.success("Logged out successfully");

      window.location.replace("/login");
    } catch {
      toast.error("Logout failed. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const testProtectedAPI = async () => {
    setLoading(true);

    try {
      const response = await api.get("/auth/me");

      toast.success(
        `Authenticated as ${response.data.data.name}`
      );
    } catch {
      toast.error("Authentication request failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between
        px-6 sm:px-10 py-5 border-b border-slate-800">

        <div className="flex items-center gap-3">
          <Layers className="text-indigo-400" size={28} />

          <h1 className="text-xl font-bold">
            WorkForge
          </h1>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex items-center gap-2
            bg-slate-800 hover:bg-slate-700
            rounded-lg px-4 py-2 cursor-pointer
            disabled:opacity-50"
        >
          <LogOut size={18} />
          {loggingOut ? "Signing out..." : "Logout"}
        </button>
      </header>

      <section className="max-w-6xl mx-auto p-6 sm:p-10">
        <p className="text-indigo-400 text-sm">
          YOUR WORKSPACE
        </p>

        <h2 className="text-3xl font-bold mt-3">
          Welcome, {user?.name}!
        </h2>

        <p className="text-slate-400 mt-2">
          Your WorkForge journey starts here.
        </p>

        <div className="grid sm:grid-cols-2 gap-5 mt-10">

          <div className="border border-slate-800
            rounded-xl bg-slate-900 p-6">

            <UserRound
              size={28}
              className="text-indigo-400 mb-4"
            />

            <h3 className="font-semibold text-lg">
              Your account
            </h3>

            <p className="mt-3">{user?.name}</p>

            <p className="text-sm text-slate-400">
              {user?.email}
            </p>
          </div>

          <div className="border border-slate-800
            rounded-xl bg-slate-900 p-6">

            <ShieldCheck
              size={28}
              className="text-green-400 mb-4"
            />

            <h3 className="font-semibold text-lg">
              Authentication status
            </h3>

            <p className="text-green-400 mt-3">
              Successfully authenticated
            </p>

            <button
              onClick={testProtectedAPI}
              disabled={loading || loggingOut}
              className="mt-5 bg-indigo-600
                hover:bg-indigo-500 px-4 py-2
                rounded-lg cursor-pointer
                disabled:opacity-50"
            >
              {loading ? "Checking..." : "Test protected API"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}