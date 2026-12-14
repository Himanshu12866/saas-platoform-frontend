"use client";

import { useState } from "react";
import api from "@/lib/api";
import {
  Server,
  Database,
  Layers,
  CircleCheck,
} from "lucide-react";

export default function Home() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const checkConnection = async () => {
    setLoading(true);
    setError("");
    setData(null);

    try {
      const response = await api.get("/health");
      setData(response.data);
    } catch {
      setError("Unable to connect to WorkForge API");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white
      flex items-center justify-center p-6">

      <div className="w-full max-w-xl border
        border-slate-800 bg-slate-900 rounded-2xl p-8">

        <Layers className="text-indigo-400 mb-5" size={40} />

        <h1 className="text-4xl font-bold">
          WorkForge
        </h1>

        <p className="text-slate-400 mt-2">
          Plan. Collaborate. Deliver.
        </p>

        <div className="mt-8 space-y-4">

          <div className="flex items-center gap-3">
            <CircleCheck className="text-green-400" />
            <span>Next.js frontend running</span>
          </div>

          <div className="flex items-center gap-3">
            <Server className={
              data?.success
                ? "text-green-400"
                : "text-slate-500"
            } />
            <span>
              API: {data?.success ? "Connected" : "Not verified"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Database className={
              data?.database === "connected"
                ? "text-green-400"
                : "text-slate-500"
            } />
            <span>
              MongoDB: {data?.database || "Not verified"}
            </span>
          </div>

        </div>

        {error && (
          <p className="text-red-400 mt-5">{error}</p>
        )}

        <button
          onClick={checkConnection}
          disabled={loading}
          className="mt-8 w-full rounded-lg bg-indigo-600
          hover:bg-indigo-500 py-3 font-medium cursor-pointer
          disabled:opacity-50"
        >
          {loading ? "Checking..." : "Check Connection"}
        </button>

        <p className="text-xs text-slate-500 mt-5">
          WorkForge — Development Environment
        </p>

      </div>
    </main>
  );
}