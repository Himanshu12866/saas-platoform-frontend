"use client";

import { useState } from "react";
import Link from "next/link";

import {
  Building2,
  Crown,
  Users,
  Plus,
  ArrowUpRight,
} from "lucide-react";

import { useAuthStore } from "@/store/authStore";
import { useWorkspaceStore } from "@/store/workspaceStore";

import CreateWorkspaceModal from
  "@/components/workspace/CreateWorkspaceModal";

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);

  const workspaces = useWorkspaceStore(
    (state) => state.workspaces
  );

  const [showCreate, setShowCreate] = useState(false);

  const ownedWorkspaces = workspaces.filter(
    (workspace) => workspace.role === "OWNER"
  ).length;

  const stats = [
    {
      label: "Total workspaces",
      value: workspaces.length,
      icon: Building2,
      color: "text-indigo-400",
    },
    {
      label: "Owned workspaces",
      value: ownedWorkspaces,
      icon: Crown,
      color: "text-emerald-400",
    },
    {
      label: "Joined workspaces",
      value: workspaces.length - ownedWorkspaces,
      icon: Users,
      color: "text-blue-400",
    },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row
        sm:items-center justify-between gap-5">

        <div>
          <p className="text-indigo-400 text-sm mb-2">
            WORKSPACE OVERVIEW
          </p>

          <h1 className="text-3xl sm:text-4xl font-bold">
            Welcome back, {user?.name?.split(" ")[0]}!
          </h1>

          <p className="text-slate-400 mt-3">
            Manage your organizations from one place.
          </p>
        </div>

        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center justify-center gap-2
            bg-indigo-600 hover:bg-indigo-500 rounded-lg
            px-5 py-3 cursor-pointer text-sm font-medium"
        >
          <Plus size={19} />
          Create workspace
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3
        gap-5 mt-9">

        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="bg-slate-900 border border-slate-800
                rounded-xl p-6"
            >
              <div className="flex justify-between items-center">
                <p className="text-slate-400 text-sm">
                  {stat.label}
                </p>

                <Icon size={22} className={stat.color} />
              </div>

              <h2 className="text-4xl font-bold mt-5">
                {stat.value}
              </h2>
            </div>
          );
        })}
      </div>

      {/* Workspace listing */}
      <section className="mt-12">
        <h2 className="text-2xl font-semibold">
          Your workspaces
        </h2>

        <p className="text-slate-400 text-sm mt-2">
          Select a workspace to manage your team and projects.
        </p>

        {workspaces.length === 0 ? (
          <div className="mt-6 border border-dashed
            border-slate-700 rounded-xl py-16
            flex flex-col items-center text-center px-6">

            <Building2 size={45} className="text-slate-600" />

            <h3 className="text-xl font-semibold mt-5">
              No workspaces yet
            </h3>

            <p className="text-slate-400 mt-2">
              Create your first workspace to get started.
            </p>

            <button
              onClick={() => setShowCreate(true)}
              className="mt-6 px-5 py-3 bg-indigo-600
                rounded-lg cursor-pointer"
            >
              Create first workspace
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2
            2xl:grid-cols-3 gap-5 mt-6">

            {workspaces.map((workspace) => (
              <Link
                key={workspace._id}
                href={`/workspaces/${workspace._id}`}
                className="group bg-slate-900 border
                  border-slate-800 rounded-xl p-6
                  hover:border-indigo-500/70 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div className="w-12 h-12 bg-indigo-600/20
                    text-indigo-300 rounded-xl flex
                    items-center justify-center font-bold">

                    {workspace.name
                      .split(" ")
                      .map((word) => word[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>

                  <ArrowUpRight
                    size={21}
                    className="text-slate-600
                      group-hover:text-indigo-400"
                  />
                </div>

                <h3 className="text-xl font-semibold mt-5
                  break-words">
                  {workspace.name}
                </h3>

                <p className="text-sm text-slate-400 mt-2
                  line-clamp-2 min-h-10">
                  {workspace.description ||
                    "No description provided"}
                </p>

                <div className="flex justify-between items-center
                  gap-3 mt-6 pt-4 border-t border-slate-800">

                  <span className="text-xs px-3 py-1.5
                    rounded-md bg-indigo-500/15 text-indigo-300">
                    {workspace.role}
                  </span>

                  <span className="text-xs text-slate-400">
                    Open workspace →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {showCreate && (
        <CreateWorkspaceModal
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  );
}