"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";

import {
  Layers,
  LayoutDashboard,
  Building2,
  Users,
  Settings,
  Plus,
  LogOut,
  FolderKanban,
} from "lucide-react";

import toast from "react-hot-toast";

import { useAuthStore } from "@/store/authStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import CreateWorkspaceModal from "@/components/workspace/CreateWorkspaceModal";

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();

  const workspaceId = params.workspaceId;

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const workspaces = useWorkspaceStore((state) => state.workspaces);

  const reset = useWorkspaceStore((state) => state.reset);

  const [showCreate, setShowCreate] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const activeWorkspace = workspaces.find((item) => item._id === workspaceId);

  const navigation = [
    {
      label: "All workspaces",
      href: "/dashboard",
      icon: Building2,
    },
    ...(activeWorkspace
      ? [
          {
            label: "Overview",
            href: `/workspaces/${workspaceId}`,
            icon: LayoutDashboard,
          },
          {
            label: "Team members",
            href: `/workspaces/${workspaceId}/members`,
            icon: Users,
          },
          {
            label: "Settings",
            href: `/workspaces/${workspaceId}/settings`,
            icon: Settings,
          },
          {
            label: "Projects",
            href: `/workspaces/${workspaceId}/projects`,
            icon: FolderKanban,
          },
          {
            label: "Account settings",
            href: `/account`,
            icon: Settings,
          },
        ]
      : []),
  ];

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await logout();
      reset();

      window.location.replace("/login");
    } catch {
      toast.error("Logout failed. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <aside
        className="w-full lg:w-64 lg:sticky lg:top-0
          lg:h-screen shrink-0 flex flex-col
          bg-slate-900 border-b lg:border-b-0
          lg:border-r border-slate-800 p-4"
      >
        <Link href="/dashboard" className="flex items-center gap-3 px-2 py-4">
          <div className="bg-indigo-600 rounded-lg p-2">
            <Layers size={24} />
          </div>

          <span className="text-xl font-bold">WorkForge</span>
        </Link>

        {/* Workspace switcher */}
        <div className="mt-5">
          <label
            htmlFor="workspace-switcher"
            className="text-xs text-slate-500 uppercase px-2"
          >
            Switch workspace
          </label>

          <select
            id="workspace-switcher"
            value={activeWorkspace?._id || ""}
            onChange={(event) => {
              const id = event.target.value;

              router.push(id ? `/workspaces/${id}` : "/dashboard");
            }}
            className="w-full mt-2 bg-slate-950 border
              border-slate-700 rounded-lg px-3 py-3
              text-sm outline-none cursor-pointer"
          >
            <option value="">All workspaces</option>

            {workspaces.map((workspace) => (
              <option key={workspace._id} value={workspace._id}>
                {workspace.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 text-sm
              text-indigo-400 hover:text-indigo-300
              px-2 py-4 cursor-pointer"
          >
            <Plus size={17} />
            Create workspace
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 flex flex-col gap-1 mt-4">
          <p
            className="text-xs text-slate-500
            uppercase px-3 mb-3"
          >
            Workspace
          </p>

          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href === `/workspaces/${workspaceId}/projects` &&
                pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-3
                  rounded-lg px-3 py-3 text-sm transition-colors
                  ${
                    isActive
                      ? "bg-indigo-500/15 text-indigo-300"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
              >
                <Icon size={19} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User account */}
        <div
          className="border-t border-slate-800
          mt-5 pt-5 flex items-center gap-3"
        >
          <div
            className="w-10 h-10 rounded-full
            bg-indigo-600 flex items-center justify-center
            shrink-0 font-semibold"
          >
            {user?.name?.slice(0, 2).toUpperCase()}
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{user?.name}</p>

            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            title="Logout"
            aria-label="Logout"
            className="text-slate-400 hover:text-red-400
              cursor-pointer disabled:opacity-50"
          >
            <LogOut size={19} />
          </button>
        </div>
      </aside>

      {showCreate && (
        <CreateWorkspaceModal onClose={() => setShowCreate(false)} />
      )}
    </>
  );
}
