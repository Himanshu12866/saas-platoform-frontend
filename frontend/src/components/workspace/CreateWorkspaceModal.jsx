"use client";

import { useEffect, useRef, useState } from "react";
import { X, Building2, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { useWorkspaceStore } from "@/store/workspaceStore";

export default function CreateWorkspaceModal({ onClose }) {
  const router = useRouter();
  const dialogRef = useRef(null);

  const createWorkspace = useWorkspaceStore(
    (state) => state.createWorkspace
  );

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => dialog?.close();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    if (name.trim().length < 2) {
      toast.error("Enter a valid workspace name");
      return;
    }

    setLoading(true);

    try {
      const workspace = await createWorkspace({
        name: name.trim(),
        description: description.trim(),
      });

      toast.success("Workspace created successfully");

      onClose();

      router.push(`/workspaces/${workspace._id}`);
    } catch (error) {
      toast.error(
        error.response?.data?.errors?.[0]?.message ||
        error.response?.data?.message ||
        "Failed to create workspace"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="workspace-modal-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onClose();
      }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)]
        max-w-lg rounded-2xl border border-slate-700
        bg-slate-900 text-white p-6 sm:p-8
        backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex justify-between items-start">
        <div className="p-3 rounded-xl bg-indigo-500/15">
          <Building2 className="text-indigo-400" size={28} />
        </div>

        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          disabled={loading}
          className="text-slate-400 hover:text-white
            cursor-pointer disabled:opacity-50"
        >
          <X size={22} />
        </button>
      </div>

      <h2
        id="workspace-modal-title"
        className="text-2xl font-semibold mt-5"
      >
        Create a workspace
      </h2>

      <p className="text-slate-400 text-sm mt-2">
        Give your team a place to organize projects and
        collaborate together.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        <div>
          <label
            htmlFor="workspace-name"
            className="block text-sm mb-2"
          >
            Workspace name
          </label>

          <input
            id="workspace-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Nova Technologies"
            minLength={2}
            maxLength={80}
            required
            className="w-full rounded-lg border border-slate-700
              bg-slate-950 px-4 py-3 outline-none
              focus:border-indigo-500"
          />
        </div>

        <div>
          <label
            htmlFor="workspace-description"
            className="block text-sm mb-2"
          >
            Description (optional)
          </label>

          <textarea
            id="workspace-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell us about your workspace..."
            rows={4}
            maxLength={500}
            className="w-full rounded-lg border border-slate-700
              bg-slate-950 px-4 py-3 outline-none
              focus:border-indigo-500 resize-none"
          />

          <p className="text-xs text-slate-500 text-right mt-1">
            {description.length}/500
          </p>
        </div>

        <div className="flex justify-end gap-3 pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-5 py-2.5 rounded-lg border
              border-slate-700 hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5
              bg-indigo-600 hover:bg-indigo-500 rounded-lg
              cursor-pointer disabled:opacity-50"
          >
            {loading && (
              <LoaderCircle size={18} className="animate-spin" />
            )}

            {loading ? "Creating..." : "Create workspace"}
          </button>
        </div>
      </form>
    </dialog>
  );
}