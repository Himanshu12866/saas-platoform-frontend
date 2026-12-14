"use client";

import { useEffect } from "react";
import { LoaderCircle, Layers } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

export default function AuthProvider({ children }) {
  const status = useAuthStore((state) => state.status);

  const initializeAuth = useAuthStore(
    (state) => state.initializeAuth
  );

  const retryInitialization = useAuthStore(
    (state) => state.retryInitialization
  );

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  if (status === "checking") {
    return (
      <div className="min-h-screen bg-slate-950 text-white
        flex flex-col items-center justify-center gap-4">

        <Layers size={45} className="text-indigo-500" />

        <h1 className="text-2xl font-bold">WorkForge</h1>

        <LoaderCircle
          size={25}
          className="animate-spin text-indigo-400"
        />

        <p className="text-sm text-slate-400">
          Initializing your workspace...
        </p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="min-h-screen bg-slate-950 text-white
        flex flex-col items-center justify-center gap-4">

        <h1>Unable to verify your session</h1>

        <button
          onClick={retryInitialization}
          className="bg-indigo-600 rounded-lg px-5 py-2"
        >
          Try again
        </button>
      </div>
    );
  }

  return children;
}