"use client";

import { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  Pencil,
  Trash2,
  Send,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";

import { commentService } from "@/services/comment.service";
import { useAuthStore } from "@/store/authStore";
import {
  useDeferredProjectRefresh,
} from "@/hooks/useProjectRealtime";
export default function TaskComments({
  workspaceId,
  projectId,
  taskId,
  currentRole,
  readOnly = false,
  onBusyChange,
}) {
  const user = useAuthStore((state) => state.user);

  const userId = user?.id || user?._id;

  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState("");

  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(null);
  const [busy, setBusy] = useState(false);

  const mutationLock = useRef(false);

  const canWrite =
    !readOnly &&
    Boolean(userId) &&
    ["OWNER", "ADMIN", "MEMBER"].includes(currentRole);

  const canModerate = ["OWNER", "ADMIN"].includes(
    currentRole
  );

  const requestKey = JSON.stringify([
    workspaceId,
    projectId,
    taskId,
    userId,
    page,
    revision,
  ]);

  // Load comments
  useEffect(() => {
    let active = true;

    async function loadComments() {
      try {
        const result = await commentService.getAll(
          workspaceId,
          projectId,
          taskId,
          {
            page,
            limit: 20,
          }
        );

        if (active) {
          setSnapshot({
            key: requestKey,
            data: result,
          });
        }
      } catch (error) {
        if (active) {
          setSnapshot({
            key: requestKey,
            error:
              error.response?.data?.message ||
              "Unable to load comments",
          });
        }
      }
    }

    if (userId) {
      loadComments();
    }

    return () => {
      active = false;
    };
  }, [
    workspaceId,
    projectId,
    taskId,
    userId,
    page,
    requestKey,
  ]);

  const current =
    snapshot?.key === requestKey ? snapshot : null;

  const loading = !current;
  const comments = current?.data?.comments || [];
  const pagination = current?.data?.pagination;

  const refresh = (resetPage = false) => {
    if (resetPage) {
      setPage(1);
    }

    setRevision((value) => value + 1);
  };
  useDeferredProjectRefresh({
    workspaceId,
    projectId,

    blocked:
      busy ||
      Boolean(editingId),

    onRefresh: () => refresh(true),
  });

  const cancelEditing = () => {
    setEditingId(null);
    setEditContent("");
  };

  const isAuthor = (comment) => {
    const authorId =
      comment.authorId?._id || comment.authorId;

    return Boolean(userId) &&
      String(authorId) === String(userId);
  };

  // Shared mutation handler
  async function mutate(operation, onSuccess, message) {
    if (
      mutationLock.current ||
      !canWrite ||
      loading ||
      current?.error
    ) {
      return;
    }

    mutationLock.current = true;

    setBusy(true);
    onBusyChange?.(true);

    try {
      await operation();

      onSuccess();

      toast.success(message);
    } catch (error) {
      toast.error(
        error.response?.data?.errors?.[0]?.message ||
        error.response?.data?.message ||
        "Something went wrong"
      );

      // Reconcile with server state after a failed request
      refresh();
    } finally {
      mutationLock.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  // Create comment
  async function handleCreate(event) {
    event.preventDefault();

    const value = content.trim();

    if (!value || value.length > 2000) return;

    await mutate(
      () =>
        commentService.create(
          workspaceId,
          projectId,
          taskId,
          { content: value }
        ),
      () => {
        setContent("");
        cancelEditing();
        refresh(true);
      },
      "Comment added successfully"
    );
  }

  // Edit comment
  async function handleUpdate(event, comment) {
    event.preventDefault();

    const value = editContent.trim();

    if (
      !isAuthor(comment) ||
      !value ||
      value.length > 2000
    ) {
      return;
    }

    await mutate(
      () =>
        commentService.update(
          workspaceId,
          projectId,
          taskId,
          comment._id,
          { content: value }
        ),
      () => {
        cancelEditing();
        refresh();
      },
      "Comment updated successfully"
    );
  }

  // Delete comment
  async function handleDelete(comment) {
    if (
      !canWrite ||
      busy ||
      (!isAuthor(comment) && !canModerate)
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this comment?"
    );

    if (!confirmed) return;

    await mutate(
      () =>
        commentService.remove(
          workspaceId,
          projectId,
          taskId,
          comment._id
        ),
      () => {
        cancelEditing();
        refresh(true);
      },
      "Comment deleted successfully"
    );
  }

  return (
    <section className="mt-8 border-t border-slate-700 pt-6">
      {/* Discussion heading */}
      <div className="mb-5 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
          <MessageSquare size={19} />
          Discussion
          {pagination && ` (${pagination.total})`}
        </h3>

        <button
          type="button"
          disabled={loading || busy}
          onClick={() => refresh()}
          className="text-sm text-indigo-400 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      {/* Create comment */}
      {canWrite && (
        <form onSubmit={handleCreate} className="mb-6">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a comment..."
            maxLength={2000}
            rows={3}
            aria-label="Write a comment"
            disabled={busy}
            className="w-full resize-y rounded-lg border
              border-slate-700 bg-slate-950 p-3
              text-sm text-white outline-none
              focus:border-indigo-500"
          />

          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              {content.length}/2000
            </span>

            <button
              type="submit"
              disabled={
                busy ||
                loading ||
                Boolean(current?.error) ||
                !content.trim()
              }
              className="flex items-center gap-2 rounded-lg
                bg-indigo-600 px-4 py-2 text-sm text-white
                hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Send size={16} />
              )}

              Send comment
            </button>
          </div>
        </form>
      )}

      {/* Read-only message */}
      {readOnly && (
        <p className="mb-5 rounded-lg bg-slate-800 p-3 text-sm text-slate-400">
          Comments are read-only while this task or project
          is archived.
        </p>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-8">
          <Loader2 className="animate-spin text-indigo-400" />
        </div>
      )}

      {/* Error */}
      {current?.error && (
        <div className="rounded-lg bg-red-500/10 p-4 text-sm text-red-400">
          <p>{current.error}</p>

          <button
            type="button"
            disabled={busy}
            onClick={() => refresh()}
            className="mt-2 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading &&
        !current?.error &&
        comments.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-700 p-8 text-center">
            <MessageSquare className="mx-auto mb-3 text-slate-500" />

            <p className="text-sm text-slate-400">
              No comments yet.
            </p>
          </div>
        )}

      {/* Comment list */}
      <div className="space-y-4">
        {comments.map((comment) => {
          const authorName =
            comment.authorId?.name || "Unavailable user";

          const initials = authorName
            .split(" ")
            .slice(0, 2)
            .map((name) => name[0])
            .join("")
            .toUpperCase();

          return (
            <article
              key={comment._id}
              className="flex gap-3 rounded-xl border
                border-slate-800 bg-slate-800/50 p-4"
            >
              <div className="flex h-9 w-9 shrink-0
                items-center justify-center rounded-full
                bg-indigo-600 text-xs font-semibold text-white"
              >
                {initials}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-white">
                    {authorName}
                  </span>

                  {isAuthor(comment) && (
                    <span className="text-xs text-indigo-400">
                      You
                    </span>
                  )}

                  {comment.editedAt && (
                    <span className="text-xs text-slate-500">
                      (edited)
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs text-slate-500">
                  {new Date(comment.createdAt).toLocaleString()}
                </p>

                {editingId === comment._id &&
                  canWrite &&
                  isAuthor(comment) ? (
                  <form
                    onSubmit={(event) =>
                      handleUpdate(event, comment)
                    }
                    className="mt-3"
                  >
                    <textarea
                      value={editContent}
                      onChange={(e) =>
                        setEditContent(e.target.value)
                      }
                      maxLength={2000}
                      rows={3}
                      aria-label="Edit comment"
                      disabled={busy}
                      className="w-full rounded-lg border
                        border-slate-700 bg-slate-950 p-3
                        text-sm text-white"
                    />

                    <div className="mt-2 flex gap-2">
                      <button
                        type="submit"
                        disabled={busy || !editContent.trim()}
                        className="rounded-lg bg-indigo-600
                          px-3 py-2 text-xs text-white
                          disabled:opacity-50"
                      >
                        Save
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={cancelEditing}
                        className="rounded-lg bg-slate-700
                          px-3 py-2 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p className="mt-3 whitespace-pre-wrap
                      break-words text-sm leading-relaxed
                      text-slate-300"
                    >
                      {comment.content}
                    </p>

                    {canWrite && (
                      <div className="mt-3 flex gap-4">
                        {isAuthor(comment) && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingId(comment._id);
                              setEditContent(comment.content);
                            }}
                            className="flex items-center gap-1
                              text-xs text-slate-400
                              hover:text-indigo-400
                              disabled:opacity-50"
                          >
                            <Pencil size={13} />
                            Edit
                          </button>
                        )}

                        {(isAuthor(comment) ||
                          canModerate) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleDelete(comment)
                              }
                              className="flex items-center gap-1
                              text-xs text-slate-400
                              hover:text-red-400
                              disabled:opacity-50"
                            >
                              <Trash2 size={13} />
                              Delete
                            </button>
                          )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            disabled={page === 1 || busy}
            onClick={() => {
              cancelEditing();
              setPage((value) => value - 1);
            }}
            className="rounded-lg bg-slate-800 px-3 py-2
              text-xs text-white disabled:opacity-50"
          >
            Previous
          </button>

          <span className="text-xs text-slate-400">
            Page {page} of {pagination.totalPages}
          </span>

          <button
            type="button"
            disabled={!pagination.hasNextPage || busy}
            onClick={() => {
              cancelEditing();
              setPage((value) => value + 1);
            }}
            className="rounded-lg bg-slate-800 px-3 py-2
              text-xs text-white disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}