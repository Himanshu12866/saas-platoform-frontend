"use client";

import { useEffect, useRef, useState } from "react";
import { X, ListPlus, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import { taskService } from "@/services/task.service";
import {TASK_STATUSES,TASK_PRIORITIES,} from "@/constants/task";
export default function TaskFormModal({
  workspaceId,
  projectId,
  projectName,
  members,
  task = null,
  onClose,
  onSuccess,
}) {
  const dialogRef = useRef(null);
  const isEditing = Boolean(task);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    title: task?.title || "",
    description: task?.description || "",
    status: task?.status || "TODO",
    priority: task?.priority || "MEDIUM",
    assigneeId: task?.assigneeId || "",
    dueDate: task?.dueDate?.slice(0, 10) || "",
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
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setLoading(true);

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        dueDate: form.dueDate || null,
      };

      let result;

      if (isEditing) {
        // Only send assignment if it changed
        if (
          form.assigneeId !== (task.assigneeId || "")
        ) {
          payload.assigneeId = form.assigneeId || null;
        }

        result = await taskService.update(
          workspaceId,
          projectId,
          task._id,
          payload
        );
      } else {
        result = await taskService.create(
          workspaceId,
          projectId,
          {
            ...payload,
            status: form.status,
            assigneeId: form.assigneeId || null,
          }
        );
      }

      toast.success(
        isEditing
          ? "Task updated successfully"
          : `${result.taskKey} created successfully`
      );

      onSuccess(result);
      onClose();
    } catch (error) {
      toast.error(
        error.response?.data?.errors?.[0]?.message ||
        error.response?.data?.message ||
        "Unable to save task"
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass = `w-full bg-slate-950
    border border-slate-700 rounded-lg
    px-4 py-3 outline-none
    focus:border-indigo-500`;

  const labelClass = "block text-sm mb-2";

  const unavailableAssignee =
    form.assigneeId &&
    !members.some(
      (member) => member.user?._id === form.assigneeId
    );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="task-modal-title"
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
          <ListPlus
            size={28}
            className="text-indigo-400"
          />
        </div>

        <button
          type="button"
          aria-label="Close task form"
          disabled={loading}
          onClick={onClose}
          className="text-slate-400 hover:text-white
            cursor-pointer disabled:opacity-50"
        >
          <X size={24} />
        </button>
      </div>

      <h2
        id="task-modal-title"
        className="text-2xl font-semibold mt-5"
      >
        {isEditing
          ? `Edit ${task.taskKey}`
          : "Create a task"}
      </h2>

      <p className="text-sm text-slate-400 mt-2">
        {projectName}
      </p>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 mt-7"
      >
        <div>
          <label htmlFor="task-title" className={labelClass}>
            Task title
          </label>

          <input
            id="task-title"
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="Develop authentication UI"
            minLength={3}
            maxLength={150}
            className={inputClass}
            required
          />
        </div>

        <div>
          <label
            htmlFor="task-description"
            className={labelClass}
          >
            Description
          </label>

          <textarea
            id="task-description"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Describe the task requirements..."
            rows={4}
            maxLength={3000}
            className={inputClass}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {!isEditing && (
            <div>
              <label
                htmlFor="task-status"
                className={labelClass}
              >
                Status
              </label>

              <select
                id="task-status"
                name="status"
                value={form.status}
                onChange={handleChange}
                className={inputClass}
              >
                {TASK_STATUSES.map((item) => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="task-priority"
              className={labelClass}
            >
              Priority
            </label>

            <select
              id="task-priority"
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className={inputClass}
            >
              {TASK_PRIORITIES.map((item) => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-assignee"
              className={labelClass}
            >
              Assignee
            </label>

            <select
              id="task-assignee"
              name="assigneeId"
              value={form.assigneeId}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="">Unassigned</option>

              {unavailableAssignee && (
                <option
                  value={form.assigneeId}
                  disabled
                >
                  Former workspace member
                </option>
              )}

              {members
                .filter((member) => member.user?._id)
                .map((member) => (
                  <option
                    key={member.user._id}
                    value={member.user._id}
                  >
                    {member.user.name} ({member.role})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-due-date"
              className={labelClass}
            >
              Due date
            </label>

            <input
              id="task-due-date"
              type="date"
              name="dueDate"
              value={form.dueDate}
              onChange={handleChange}
              className={`${inputClass} scheme-dark`}
            />
          </div>
        </div>

        {isEditing ? (
          <p className="text-xs text-slate-500">
            Change task status using its status control
            in the task list.
          </p>
        ) : (
          <p className="text-xs text-slate-500">
            Task identifiers are generated automatically.
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="border border-slate-700
              px-5 py-3 rounded-lg cursor-pointer
              disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-500
              px-5 py-3 rounded-lg flex items-center
              gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading && (
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
            )}

            {loading
              ? "Saving..."
              : isEditing
                ? "Save changes"
                : "Create task"}
          </button>
        </div>
      </form>
    </dialog>
  );
}