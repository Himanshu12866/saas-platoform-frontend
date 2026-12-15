"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Settings, LoaderCircle, ShieldAlert } from "lucide-react";
import toast from "react-hot-toast";

import { useWorkspace } from "@/hooks/useWorkspace";
import { useWorkspaceStore } from "@/store/workspaceStore";

function SettingsForm({ workspace }) {
  const updateWorkspace = useWorkspaceStore(
    (state) => state.updateWorkspace
  );

  const [name, setName] = useState(workspace.name);

  const [description, setDescription] = useState(
    workspace.description || ""
  );

  const [loading, setLoading] = useState(false);

  const canEdit = ["OWNER", "ADMIN"].includes(
    workspace.role
  );

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canEdit || loading) return;

    if (name.trim().length < 2) {
      toast.error("Enter a valid workspace name");
      return;
    }

    setLoading(true);

    try {
      const updatedWorkspace = await updateWorkspace(
        workspace._id,
        {
          name: name.trim(),
          description: description.trim(),
        }
      );

      setName(updatedWorkspace.name);
      setDescription(updatedWorkspace.description || "");

      toast.success("Workspace updated successfully");
    } catch (error) {
      toast.error(
        error.response?.data?.errors?.[0]?.message ||
        error.response?.data?.message ||
        "Failed to update workspace"
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass = `w-full bg-slate-950 border
    border-slate-700 rounded-lg px-4 py-3 outline-none
    focus:border-indigo-500 disabled:opacity-60`;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-3">
        <Settings size={30} className="text-indigo-400" />

        <h1 className="text-3xl font-bold">
          Workspace settings
        </h1>
      </div>

      <p className="text-slate-400 mt-3">
        Manage your workspace information.
      </p>

      {!canEdit && (
        <div className="flex items-center gap-3 mt-6 p-4
          border border-amber-500/20 rounded-lg
          bg-amber-500/10 text-amber-300 text-sm">

          <ShieldAlert size={20} />

          You have read-only access to workspace settings.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-slate-900 border border-slate-800
          rounded-xl p-6 sm:p-8 mt-8 space-y-6"
      >
        <h2 className="text-xl font-semibold">
          General information
        </h2>

        <div>
          <label
            htmlFor="settings-name"
            className="block text-sm mb-2"
          >
            Workspace name
          </label>

          <input
            id="settings-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canEdit || loading}
            minLength={2}
            maxLength={80}
            className={inputClass}
            required
          />
        </div>

        <div>
          <label
            htmlFor="settings-description"
            className="block text-sm mb-2"
          >
            Description
          </label>

          <textarea
            id="settings-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!canEdit || loading}
            maxLength={500}
            rows={5}
            className={`${inputClass} resize-none`}
          />
        </div>

        <div className="border-t border-slate-800 pt-5
          flex items-center justify-between gap-4">

          <p className="text-sm text-slate-400">
            Your role: {workspace.role}
          </p>

          {canEdit && (
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2
                bg-indigo-600 hover:bg-indigo-500
                rounded-lg px-5 py-3 cursor-pointer
                disabled:opacity-50"
            >
              {loading && (
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                />
              )}

              {loading ? "Saving..." : "Save changes"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export default function WorkspaceSettingsPage() {
  const { workspaceId } = useParams();

  const {
    workspace,
    loading,
    error,
  } = useWorkspace(workspaceId);

  if (loading) {
    return (
      <LoaderCircle
        className="animate-spin text-indigo-400"
      />
    );
  }

  if (error || !workspace) {
    return (
      <p className="text-red-400">
        {error || "Workspace not found"}
      </p>
    );
  }

  return (
    <SettingsForm
      key={workspace._id}
      workspace={workspace}
    />
  );
}