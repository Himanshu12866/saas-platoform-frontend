"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import Link from "next/link";
import toast from "react-hot-toast";
// import TaskManagement from "@/components/task/TaskManagement";
import ProjectTaskViews from "@/components/task/ProjectTaskViews";
import {
  ArrowLeft,
  Pencil,
  Archive,
  ArchiveRestore,
  CalendarDays,
  Flag,
  Activity,
  LoaderCircle,
  ListChecks,
} from "lucide-react";
import DeleteProjectButton from "@/components/project/DeleteProjectButton";
import { projectService } from "@/services/project.service";
import { workspaceService } from "@/services/workspace.service";

import {
  STATUS_STYLES,
  PRIORITY_STYLES,
  formatProjectDate,
} from "@/constants/project";

import ProjectFormModal from
  "@/components/project/ProjectFormModal";

function ProjectDetails({
  workspaceId,
  projectId,
}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const router = useRouter();
  const [showEdit, setShowEdit] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProject = async () => {
      try {
        const [workspace, project] = await Promise.all([
          workspaceService.getById(workspaceId),

          projectService.getById(
            workspaceId,
            projectId
          ),
        ]);

        if (active) {
          setData({ workspace, project });
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            "Unable to load project"
          );
        }
      }
    };

    loadProject();

    return () => {
      active = false;
    };
  }, [workspaceId, projectId]);

  const projectsUrl =
    `/workspaces/${workspaceId}/projects`;

  if (error) {
    return (
      <div>
        <p className="text-red-400">{error}</p>

        <Link
          href={projectsUrl}
          className="inline-block text-indigo-400 mt-4"
        >
          Back to projects
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <LoaderCircle
        size={30}
        className="animate-spin text-indigo-400"
      />
    );
  }

  const { workspace, project } = data;

  const canManage = ["OWNER", "ADMIN"].includes(
    workspace.role
  );

  const isArchived = Boolean(project.archivedAt);

  // Update local project after an API mutation
  const updateLocalProject = (updatedProject) => {
    setData((previous) => ({
      ...previous,
      project: updatedProject,
    }));
  };

  // Archive or restore project
  const handleArchive = async () => {
    if (busy || !canManage) return;

    const action = isArchived ? "Restore" : "Archive";

    const confirmed = window.confirm(
      `${action} "${project.name}"?`
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      const updated = isArchived
        ? await projectService.restore(
          workspaceId,
          projectId
        )
        : await projectService.archive(
          workspaceId,
          projectId
        );

      updateLocalProject(updated);

      toast.success(
        isArchived
          ? "Project restored successfully"
          : "Project archived successfully"
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
        `Unable to ${action.toLowerCase()} project`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {/* Back navigation */}
      <Link
        href={projectsUrl}
        className="inline-flex items-center gap-2
          text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft size={17} />
        Back to projects
      </Link>

      {/* Project heading */}
      <div className="flex flex-wrap items-center
        justify-between gap-5 mt-7">

        <div className="flex items-center gap-4">
          <div className="bg-indigo-500/15
            text-indigo-300 min-w-16 h-16 px-3
            rounded-xl flex items-center
            justify-center font-bold text-lg">

            {project.key}
          </div>

          <div>
            <h1 className="text-3xl font-bold break-words">
              {project.name}
            </h1>

            <p className="text-sm text-slate-400 mt-2">
              {workspace.name} / Project overview
            </p>
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-3">
            {!isArchived && (
              <button
                onClick={() => setShowEdit(true)}
                disabled={busy}
                className="flex items-center gap-2
                  bg-indigo-600 hover:bg-indigo-500
                  px-4 py-2.5 rounded-lg text-sm
                  cursor-pointer disabled:opacity-50"
              >
                <Pencil size={16} />
                Edit project
              </button>
            )}

            <button
              disabled={busy}
              onClick={handleArchive}
              className="flex items-center gap-2
                border border-slate-700 px-4 py-2.5
                rounded-lg text-sm cursor-pointer
                hover:bg-slate-800 disabled:opacity-50"
            >
              {busy ? (
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
              ) : isArchived ? (
                <ArchiveRestore size={16} />
              ) : (
                <Archive size={16} />
              )}

              {isArchived
                ? "Restore project"
                : "Archive project"}
            </button>
            <DeleteProjectButton
              workspaceId={workspaceId}
              project={project}
              currentRole={workspace.role}
              disabled={busy}
              onDeleted={() => router.replace(projectsUrl)}
            />
          </div>
        )}
      </div>

      {/* Archived project notice */}
      {isArchived && (
        <div className="mt-6 bg-amber-500/10
          border border-amber-500/20 rounded-xl
          p-4 text-sm text-amber-300">

          This project is archived.
          Restore it before making changes.
        </div>
      )}

      {/* Project information */}
      <div className="grid sm:grid-cols-2
        xl:grid-cols-3 gap-5 mt-8">

        <div className="bg-slate-900 border
          border-slate-800 rounded-xl p-5">

          <div className="flex items-center gap-2
            text-sm text-slate-400">
            <Activity size={18} />
            Status
          </div>

          <span
            className={`inline-block mt-4 px-3 py-1.5
              rounded-md text-sm
              ${STATUS_STYLES[project.status] || ""}`}
          >
            {project.status.replaceAll("_", " ")}
          </span>
        </div>

        <div className="bg-slate-900 border
          border-slate-800 rounded-xl p-5">

          <div className="flex items-center gap-2
            text-sm text-slate-400">
            <Flag size={18} />
            Priority
          </div>

          <p
            className={`mt-4 font-semibold
              ${PRIORITY_STYLES[project.priority] || ""}`}
          >
            {project.priority}
          </p>
        </div>

        <div className="bg-slate-900 border
          border-slate-800 rounded-xl p-5">

          <div className="flex items-center gap-2
            text-sm text-slate-400">
            <CalendarDays size={18} />
            Due date
          </div>

          <p className="font-semibold mt-4">
            {formatProjectDate(project.dueDate)}
          </p>
        </div>
      </div>

      {/* Project description */}
      <section className="bg-slate-900 border
        border-slate-800 rounded-xl p-6 mt-6">

        <h2 className="text-lg font-semibold">
          About this project
        </h2>

        <p className="text-sm text-slate-400
          leading-relaxed whitespace-pre-wrap
          break-words mt-4">

          {project.description ||
            "No description provided."}
        </p>

        <div className="flex flex-wrap gap-6
          border-t border-slate-800 mt-6 pt-5
          text-xs text-slate-400">

          <span>
            Created:{" "}
            {formatProjectDate(project.createdAt)}
          </span>

          <span>
            Last updated:{" "}
            {formatProjectDate(project.updatedAt)}
          </span>
        </div>
      </section>

      {/* <TaskManagement
        key={`${workspaceId}:${projectId}`}
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        currentRole={workspace.role}
        projectArchived={isArchived}
      /> */}
      <ProjectTaskViews
        key={`${workspaceId}:${projectId}`}
        workspaceId={workspaceId}
        projectId={projectId}
        projectName={project.name}
        currentRole={workspace.role}
        projectArchived={isArchived}
      />
      {/* Edit modal */}
      {showEdit && canManage && !isArchived && (
        <ProjectFormModal
          workspaceId={workspaceId}
          project={project}
          onClose={() => setShowEdit(false)}
          onSuccess={updateLocalProject}
        />
      )}
    </div>
  );
}

export default function ProjectDetailsPage() {
  const { workspaceId, projectId } = useParams();

  return (
    <ProjectDetails
      key={`${workspaceId}:${projectId}`}
      workspaceId={workspaceId}
      projectId={projectId}
    />
  );
}