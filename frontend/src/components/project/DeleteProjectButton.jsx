"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { projectService } from "@/services/project.service";

export default function DeleteProjectButton({
  workspaceId,
  project,
  currentRole,
  disabled = false,
  onDeleted,
}) {
  const router = useRouter();
  const dialogRef = useRef(null);
  const pendingRef = useRef(false);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);

  const allowed = Boolean(
    workspaceId &&
    project?._id &&
    project?.archivedAt &&
    currentRole === "OWNER"
  );

  const confirmed = confirmation.trim() === "DELETE";

  const close = () => {
    if (pendingRef.current) return;
    dialogRef.current?.close();
    setConfirmation("");
  };

  const handleDelete = async () => {
    if (!allowed || !confirmed || disabled || pendingRef.current) return;

    pendingRef.current = true;
    setPending(true);
    let deleted = false;

    try {
      await projectService.deletePermanently(workspaceId, project._id);
      deleted = true;
      toast.success("Project permanently deleted");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to permanently delete project"
      );
    } finally {
      pendingRef.current = false;
      setPending(false);
    }

    if (deleted) {
      close();
      if (onDeleted) {
        onDeleted();
      } else {
        // The workspace page is the parent of the project details route.
        router.replace(`/workspaces/${workspaceId}`);
      }
    }
  };

  if (!allowed) return null;

  return (
    <>
      <button
        type="button"
        disabled={disabled || pending}
        onClick={() => {
          setConfirmation("");
          dialogRef.current?.showModal();
        }}
        className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50"
      >
        <Trash2 size={16} />
        Delete permanently
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Permanently delete project"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClose={() => setConfirmation("")}
        className="m-auto w-[95vw] max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-white shadow-2xl backdrop:bg-black/70"
      >
        <h2 className="text-lg font-semibold text-red-300">
          Permanently delete project?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          <strong>{project.name}</strong> ({project.key}) and all its tasks,
          comments and activity records will be permanently deleted.
          This cannot be undone.
        </p>

        <label className="mt-5 block text-sm text-slate-300">
          Type DELETE to confirm
          <input
            type="text"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            disabled={pending}
            autoComplete="off"
            spellCheck={false}
            className="mt-2 w-full rounded-lg border border-red-500/40 bg-slate-950 px-3 py-2 text-white outline-none focus:border-red-400 disabled:opacity-50"
          />
        </label>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={close}
            disabled={pending}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={!confirmed || pending || disabled}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
          >
            {pending && <Loader2 size={15} className="animate-spin" />}
            {pending ? "Deleting..." : "Delete permanently"}
          </button>
        </div>
      </dialog>
    </>
  );
}
