"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Layers, CircleCheck } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

export default function AuthLayout({ children }) {
  const router = useRouter();
  const status = useAuthStore((state) => state.status);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    }
  }, [status, router]);

  if (status !== "unauthenticated") return null;

  const features = [
    "Organize projects with clarity",
    "Collaborate with your team in real time",
    "Track progress and deliver confidently",
  ];

  return (
    <main className="min-h-screen grid lg:grid-cols-2
      bg-slate-950 text-white">

      {/* Branding section */}
      <section className="hidden lg:flex flex-col
        justify-between relative overflow-hidden
        bg-indigo-950 p-14">

        <div className="absolute w-[500px] h-[500px]
          rounded-full border border-indigo-500/20
          -bottom-40 -right-40"
        />

        <div className="absolute w-[650px] h-[650px]
          rounded-full border border-indigo-500/10
          -bottom-56 -right-56"
        />

        <div className="relative flex items-center gap-3">
          <div className="bg-indigo-600 rounded-xl p-3">
            <Layers size={28} />
          </div>

          <span className="font-bold text-2xl">
            WorkForge
          </span>
        </div>

        <div className="relative max-w-lg">
          <span className="text-indigo-300 text-sm
            tracking-widest uppercase">
            Built for ambitious teams
          </span>

          <h1 className="text-5xl xl:text-6xl
            font-bold leading-tight mt-5">
            Great work starts with
            <span className="text-indigo-400">
              {" "}great teams.
            </span>
          </h1>

          <p className="text-indigo-200/70 mt-6 text-lg">
            Your projects, people and progress.
            Together in one workspace.
          </p>

          <div className="space-y-5 mt-10">
            {features.map((feature) => (
              <div
                key={feature}
                className="flex items-center gap-3"
              >
                <CircleCheck
                  size={20}
                  className="text-indigo-400 shrink-0"
                />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-sm text-indigo-300/60">
          WorkForge — Plan. Collaborate. Deliver.
        </p>
      </section>

      {/* Authentication form */}
      <section className="flex items-center justify-center
        p-6 sm:p-12">

        <div className="w-full max-w-md">

          <div className="flex lg:hidden items-center
            gap-3 mb-10">

            <Layers className="text-indigo-400" size={32} />

            <span className="text-2xl font-bold">
              WorkForge
            </span>
          </div>

          {children}
        </div>
      </section>
    </main>
  );
}