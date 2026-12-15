"use client";

import { useEffect, useRef, useState } from "react";

import {
  X,
  FolderPlus,
  LoaderCircle,
} from "lucide-react";

import toast from "react-hot-toast";

import { projectService } from "@/services/project.service";

import {
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
} from "@/constants/project";

export default function ProjectFormModal({
  workspaceId,
  project = null,
  onClose,
  onSuccess,
}) {
  const dialogRef = useRef(null);

  const isEditing = Boolean(project);

  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: project?.name || "",
    key: project?.key || "",
    description: project?.description || "",
    status: project?.status || "PLANNED",
    priority: project?.priority || "MEDIUM",
    dueDate: project?.dueDate?.slice(0, 10) || "",
  });

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => dialog?.close();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]:
        name === "key"
          ? value.toUpperCase()
          : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        status: form.status,
        priority: form.priority,
        dueDate: form.dueDate || null,
      };

      let result;

      if (isEditing) {
        result = await projectService.update(
          workspaceId,
          project._id,
          payload
        );
      } else {
        result = await projectService.create(
          workspaceId,
          {
            ...payload,
            key: form.key.trim(),
          }
        );
      }

      toast.success(
        isEditing
          ? "Project updated successfully"
          : "Project created successfully"
      );

      onSuccess(result);
      onClose();
    } catch (error) {
      toast.error(
        error.response?.data?.errors?.[0]?.message ||
        error.response?.data?.message ||
        "Unable to save project"
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass = `w-full bg-slate-950
    border border-slate-700 rounded-lg px-4 py-3
    outline-none focus:border-indigo-500
    disabled:opacity-50`;

  const labelClass = "block text-sm mb-2";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="project-modal-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!loading) onClose();
      }}
      className="fixed inset-0 m-auto
        w-[calc(100%-2rem)] max-w-xl
        max-h-[90vh] overflow-y-auto
        bg-slate-900 text-white
        rounded-2xl border border-slate-700 p-7
        backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex justify-between items-start">
        <div className="bg-indigo-500/15 p-3 rounded-xl">
          <FolderPlus
            size={27}
            className="text-indigo-400"
          />
        </div>

        <button
          type="button"
          aria-label="Close project form"
          disabled={loading}
          onClick={onClose}
          className="text-slate-400 hover:text-white
            cursor-pointer disabled:opacity-50"
        >
          <X size={24} />
        </button>
      </div>

      <h2
        id="project-modal-title"
        className="text-2xl font-semibold mt-5"
      >
        {isEditing ? "Edit project" : "Create a project"}
      </h2>

      <p className="text-sm text-slate-400 mt-2">
        {isEditing
          ? "Update your project information."
          : "Give your team a place to plan and collaborate."}
      </p>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 mt-7"
      >
        <div>
          <label htmlFor="project-name" className={labelClass}>
            Project name
          </label>

          <input
            id="project-name"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Hospital Website"
            minLength={3}
            maxLength={100}
            className={inputClass}
            required
          />
        </div>

        <div>
          <label htmlFor="project-key" className={labelClass}>
            Project key
          </label>

          <input
            id="project-key"
            name="key"
            value={form.key}
            onChange={handleChange}
            placeholder="WEB"
            pattern="[A-Z][A-Z0-9]{1,9}"
            minLength={2}
            maxLength={10}
            disabled={isEditing}
            className={inputClass}
            required
          />

          <p className="text-xs text-slate-500 mt-2">
            2–10 letters or digits, starting with a letter.
            Cannot be changed after creation.
          </p>
        </div>

        <div>
          <label htmlFor="project-description" className={labelClass}>
            Description
          </label>

          <textarea
            id="project-description"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="What is this project about?"
            rows={4}
            maxLength={1000}
            className={inputClass}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="project-status" className={labelClass}>
              Status
            </label>

            <select
              id="project-status"
              name="status"
              value={form.status}
              onChange={handleChange}
              className={inputClass}
            >
              {PROJECT_STATUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="project-priority" className={labelClass}>
              Priority
            </label>

            <select
              id="project-priority"
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className={inputClass}
            >
              {PROJECT_PRIORITIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="project-date" className={labelClass}>
            Due date
          </label>

          <input
            id="project-date"
            type="date"
            name="dueDate"
            value={form.dueDate}
            onChange={handleChange}
            className={`${inputClass} scheme-dark`}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-indigo-600
            hover:bg-indigo-500 rounded-lg py-3
            flex items-center justify-center gap-2
            cursor-pointer disabled:opacity-50"
        >
          {loading && (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          )}

          {loading
            ? "Saving project..."
            : isEditing
              ? "Save changes"
              : "Create project"}
        </button>
      </form>
    </dialog>
  );
}