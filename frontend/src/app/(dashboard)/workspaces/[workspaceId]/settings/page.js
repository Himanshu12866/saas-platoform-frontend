"use client";

import { useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Settings, LoaderCircle, ShieldAlert, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

import { useWorkspace } from "@/hooks/useWorkspace";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { workspaceService } from "@/services/workspace.service";

function SettingsForm({ workspace }) {
  const updateWorkspace = useWorkspaceStore(
    (state) => state.updateWorkspace
  );

  const [name, setName] = useState(workspace.name);

  const [description, setDescription] = useState(
    workspace.description || ""
  );

  const [loading, setLoading] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const deletionPending = useRef(false);
  const canDelete = workspace.role === "OWNER";
  const confirmed = confirmation === workspace.name;
  const router = useRouter();

  const canEdit = ["OWNER", "ADMIN"].includes(
    workspace.role
  );

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canEdit || loading || deletionPending.current) return;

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

  const handleDeleteWorkspace = async () => {
    if (!canDelete || !confirmed || loading || deletionPending.current) return;

    deletionPending.current = true;
    setDeleting(true);
    let deleted = false;

    try {
      await workspaceService.deletePermanently(workspace._id, confirmation);
      deleted = true;
      toast.success("Workspace permanently deleted");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to delete workspace"
      );
    } finally {
      deletionPending.current = false;
      setDeleting(false);
    }

    if (deleted) {
      useWorkspaceStore
        .getState()
        .removeWorkspaceFromCache(workspace._id);

      router.replace("/dashboard");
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
            disabled={!canEdit || loading || deleting}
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
            disabled={!canEdit || loading || deleting}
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
              disabled={loading || deleting}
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

      {canDelete && (
        <section className="mt-8 rounded-xl border border-red-500/30 bg-slate-900 p-6 sm:p-8">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-red-400">
            <ShieldAlert size={22} />
            Danger Zone
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            Deleting this workspace permanently removes all its projects, tasks,
            comments, activity logs, invitations and memberships. Personal user
            accounts are not deleted.
          </p>

          {showDelete ? (
            <div className="mt-5 rounded-lg border border-red-500/20 bg-red-500/5 p-4">
              <p className="text-sm font-medium text-red-300">
                This action cannot be undone.
              </p>
              <label className="mt-4 block text-sm text-slate-300" htmlFor="delete-workspace-confirmation">
                Type the exact workspace name: <strong className="text-white">{workspace.name}</strong>
              </label>
              <input
                id="delete-workspace-confirmation"
                type="text"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                disabled={deleting}
                autoComplete="off"
                spellCheck={false}
                className="mt-2 w-full rounded-lg border border-red-500/40 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-red-400 disabled:opacity-50"
              />
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDeleteWorkspace}
                  disabled={!confirmed || loading || deleting}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
                >
                  {deleting && <LoaderCircle size={16} className="animate-spin" />}
                  {deleting ? "Deleting..." : "Permanently delete workspace"}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => {
                    setShowDelete(false);
                    setConfirmation("");
                  }}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowDelete(true)}
              disabled={loading || deleting}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              <Trash2 size={16} />
              Delete workspace
            </button>
          )}
        </section>
      )}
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
