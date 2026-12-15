"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import {
  Plus,
  Search,
  FolderKanban,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { projectService } from "@/services/project.service";
import { workspaceService } from "@/services/workspace.service";

import { PROJECT_STATUSES } from "@/constants/project";

import ProjectCard from "@/components/project/ProjectCard";
import ProjectFormModal from "@/components/project/ProjectFormModal";

// Separate component for fetching project results
function ProjectResults({
  workspaceId,
  filters,
  onPageChange,
}) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    const loadProjects = async () => {
      try {
        const data = await projectService.getAll(
          workspaceId,
          {
            page: filters.page,
            limit: 10,
            archived: filters.archived,

            ...(filters.status && {
              status: filters.status,
            }),

            ...(filters.search && {
              search: filters.search,
            }),
          }
        );

        if (active) setResult(data);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            "Unable to load projects"
          );
        }
      }
    };

    loadProjects();

    return () => {
      active = false;
    };
  }, [
    workspaceId,
    filters.page,
    filters.archived,
    filters.status,
    filters.search,
    attempt,
  ]);

  if (error) {
    return (
      <div className="mt-7">
        <p className="text-red-400">{error}</p>

        <button
          onClick={() => {
            setError("");
            setAttempt((previous) => previous + 1);
          }}
          className="mt-3 text-indigo-400 cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="flex justify-center py-20">
        <LoaderCircle
          size={30}
          className="animate-spin text-indigo-400"
        />
      </div>
    );
  }

  const { projects, pagination } = result;

  return (
    <>
      {/* Results count */}
      <div className="mt-6 text-sm text-slate-400">
        {pagination.total} matching projects
      </div>

      {/* Project cards */}
      {projects.length ? (
        <div className="grid sm:grid-cols-2
          xl:grid-cols-3 gap-5 mt-5">

          {projects.map((project) => (
            <ProjectCard
              key={project._id}
              workspaceId={workspaceId}
              project={project}
            />
          ))}
        </div>
      ) : (
        <div className="border border-dashed
          border-slate-700 rounded-2xl
          py-20 text-center mt-6">

          <FolderKanban
            size={42}
            className="text-slate-600 mx-auto"
          />

          <h2 className="text-lg font-medium mt-4">
            No projects found
          </h2>

          <p className="text-sm text-slate-400 mt-2">
            {filters.archived === "true"
              ? "There are no matching archived projects."
              : "Create a project or try changing your filters."}
          </p>
        </div>
      )}

      {/* Server-side pagination */}
      {(pagination.totalPages > 1 ||
        filters.page > 1) && (
        <div className="flex items-center justify-center
          flex-wrap gap-5 mt-8">

          <button
            disabled={filters.page <= 1}
            onClick={() =>
              onPageChange(filters.page - 1)
            }
            className="flex items-center gap-2
              border border-slate-700 px-4 py-2
              rounded-lg cursor-pointer
              disabled:opacity-40
              disabled:cursor-not-allowed"
          >
            <ChevronLeft size={16} />
            Previous
          </button>

          <span className="text-sm text-slate-400">
            Page {pagination.page} of{" "}
            {Math.max(pagination.totalPages, 1)}
          </span>

          <button
            disabled={!pagination.hasNextPage}
            onClick={() =>
              onPageChange(filters.page + 1)
            }
            className="flex items-center gap-2
              border border-slate-700 px-4 py-2
              rounded-lg cursor-pointer
              disabled:opacity-40
              disabled:cursor-not-allowed"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </>
  );
}

function WorkspaceProjects({ workspaceId }) {
  const router = useRouter();

  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [searchInput, setSearchInput] = useState("");

  const [filters, setFilters] = useState({
    search: "",
    status: "",
    archived: "false",
    page: 1,
  });

  useEffect(() => {
    let active = true;

    workspaceService
      .getById(workspaceId)
      .then((data) => {
        if (active) setWorkspace(data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message ||
            "Unable to load workspace"
          );
        }
      });

    return () => {
      active = false;
    };
  }, [workspaceId]);

  if (error) {
    return <p className="text-red-400">{error}</p>;
  }

  if (!workspace) {
    return (
      <LoaderCircle
        size={30}
        className="animate-spin text-indigo-400"
      />
    );
  }

  const canManage = ["OWNER", "ADMIN"].includes(
    workspace.role
  );

  const updateFilters = (changes) => {
    setFilters((previous) => ({
      ...previous,
      ...changes,
      page: 1,
    }));
  };

  const handleSearch = (event) => {
    event.preventDefault();

    updateFilters({
      search: searchInput.trim(),
    });
  };

  const controlClass = `bg-slate-900 border
    border-slate-700 rounded-lg px-4 py-3
    text-sm outline-none focus:border-indigo-500`;

  return (
    <div>
      {/* Page heading */}
      <div className="flex flex-wrap justify-between
        items-center gap-5">

        <div>
          <div className="flex items-center gap-3">
            <FolderKanban
              size={30}
              className="text-indigo-400"
            />

            <h1 className="text-3xl font-bold">
              Projects
            </h1>
          </div>

          <p className="text-slate-400 mt-3">
            Manage projects in {workspace.name}.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2
              bg-indigo-600 hover:bg-indigo-500
              rounded-lg px-5 py-3 text-sm
              cursor-pointer"
          >
            <Plus size={19} />
            New project
          </button>
        )}
      </div>

      {/* Current / Archived tabs */}
      <div className="flex gap-7 mt-9
        border-b border-slate-800">

        {[
          { value: "false", label: "Current projects" },
          { value: "true", label: "Archived" },
        ].map((item) => (
          <button
            key={item.value}
            onClick={() =>
              updateFilters({ archived: item.value })
            }
            className={`pb-3 text-sm cursor-pointer ${
              filters.archived === item.value
                ? "text-indigo-400 border-b-2 border-indigo-500"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Search and filters */}
      <div className="flex flex-col lg:flex-row
        gap-3 mt-6">

        <form
          onSubmit={handleSearch}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-3 top-3.5
                text-slate-500"
            />

            <input
              value={searchInput}
              onChange={(e) =>
                setSearchInput(e.target.value)
              }
              aria-label="Search projects"
              maxLength={100}
              placeholder="Search by name or key..."
              className={`${controlClass} w-full pl-10`}
            />
          </div>

          <button
            type="submit"
            className="bg-slate-800 hover:bg-slate-700
              px-4 rounded-lg text-sm cursor-pointer"
          >
            Search
          </button>
        </form>

        <select
          aria-label="Filter project status"
          value={filters.status}
          onChange={(e) =>
            updateFilters({ status: e.target.value })
          }
          className={controlClass}
        >
          <option value="">All statuses</option>

          {PROJECT_STATUSES.map((item) => (
            <option
              key={item.value}
              value={item.value}
            >
              {item.label}
            </option>
          ))}
        </select>

        <button
          onClick={() => {
            setSearchInput("");

            setFilters({
              search: "",
              status: "",
              archived: "false",
              page: 1,
            });
          }}
          className="text-sm text-slate-400
            hover:text-white px-3 cursor-pointer"
        >
          Reset filters
        </button>
      </div>

      <ProjectResults
        key={JSON.stringify(filters)}
        workspaceId={workspaceId}
        filters={filters}
        onPageChange={(page) =>
          setFilters((previous) => ({
            ...previous,
            page,
          }))
        }
      />

      {showModal && canManage && (
        <ProjectFormModal
          workspaceId={workspaceId}
          onClose={() => setShowModal(false)}
          onSuccess={(project) =>
            router.push(
              `/workspaces/${workspaceId}/projects/${project._id}`
            )
          }
        />
      )}
    </div>
  );
}

export default function ProjectsPage() {
  const { workspaceId } = useParams();

  return (
    <WorkspaceProjects
      key={workspaceId}
      workspaceId={workspaceId}
    />
  );
}