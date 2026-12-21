"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import {
  Building2,
  Users,
  ShieldCheck,
  CalendarDays,
  LoaderCircle,
} from "lucide-react";

import { useWorkspace } from "@/hooks/useWorkspace";
import WorkspaceAnalytics from "@/components/workspace/WorkspaceAnalytics";
export default function WorkspaceOverview() {
  const { workspaceId } = useParams();

  const {
    workspace,
    members,
    loading,
    error,
  } = useWorkspace(workspaceId, true);

  if (loading) {
    return (
      <LoaderCircle
        className="animate-spin text-indigo-400"
        size={30}
      />
    );
  }

  if (error || !workspace) {
    return (
      <div>
        <p className="text-red-400">
          {error || "Workspace not found"}
        </p>

        <Link
          href="/dashboard"
          className="inline-block mt-4 text-indigo-400"
        >
          Back to workspaces
        </Link>
      </div>
    );
  }

  const stats = [
    {
      label: "Team members",
      value: members.length,
      icon: Users,
    },
    {
      label: "Your role",
      value: workspace.role,
      icon: ShieldCheck,
    },
    {
      label: "Created on",
      value: new Date(
        workspace.createdAt
      ).toLocaleDateString("en-IN"),
      icon: CalendarDays,
    },
  ];

  return (
    <div>
      <div className="flex items-center gap-4">
        <div className="p-4 rounded-xl bg-indigo-600/20">
          <Building2 size={32} className="text-indigo-400" />
        </div>

        <div>
          <h1 className="text-3xl font-bold">
            {workspace.name}
          </h1>

          <p className="text-slate-400 mt-2">
            {workspace.description || "Your workspace overview"}
          </p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3
        gap-5 mt-10">

        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="p-6 bg-slate-900 border
                border-slate-800 rounded-xl"
            >
              <Icon className="text-indigo-400" size={24} />

              <p className="text-sm text-slate-400 mt-4">
                {stat.label}
              </p>

              <h2 className="text-2xl font-bold mt-2">
                {stat.value}
              </h2>
            </div>
          );
        })}
      </div>

      <div className="mt-10 bg-slate-900 border
        border-slate-800 rounded-xl p-7">

        <h2 className="text-xl font-semibold">
          Your team
        </h2>

        <p className="text-slate-400 mt-2">
          View the people who belong to this workspace.
        </p>

        <Link
          href={`/workspaces/${workspaceId}/members`}
          className="inline-block bg-indigo-600
            hover:bg-indigo-500 rounded-lg px-5 py-3 mt-6"
        >
          View team members
        </Link>
      </div>
      <WorkspaceAnalytics
        key={workspace._id}
        workspaceId={workspace._id}
      />
    </div>
  );
}