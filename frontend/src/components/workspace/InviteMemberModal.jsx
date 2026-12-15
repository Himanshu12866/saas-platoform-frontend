"use client";

import { useEffect, useRef, useState } from "react";

import {
  UserPlus,
  X,
  Copy,
  CheckCircle2,
  LoaderCircle,
} from "lucide-react";

import toast from "react-hot-toast";
import { teamService } from "@/services/team.service";

export default function InviteMemberModal({
  workspaceId,
  currentRole,
  onClose,
  onCreated,
}) {
  const dialogRef = useRef(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("MEMBER");
  const [loading, setLoading] = useState(false);
  const [invitation, setInvitation] = useState(null);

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

    setLoading(true);

    try {
      const result = await teamService.createInvitation(
        workspaceId,
        {
          email: email.trim(),
          role,
        }
      );

      setInvitation(result);

      onCreated?.(result);

      toast.success("Invitation created successfully");
    } catch (error) {
      toast.error(
        error.response?.data?.errors?.[0]?.message ||
        error.response?.data?.message ||
        "Unable to create invitation"
      );
    } finally {
      setLoading(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        invitation.invitationLink
      );

      toast.success("Invitation link copied");
    } catch {
      toast.error("Please copy the link manually");
    }
  };

  const inputClass = `w-full bg-slate-950
    border border-slate-700 rounded-lg
    px-4 py-3 outline-none focus:border-indigo-500`;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="invite-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onClose();
      }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)]
        max-w-lg bg-slate-900 text-white
        border border-slate-700 rounded-2xl p-7
        backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-start justify-between">
        <div className="p-3 bg-indigo-500/15 rounded-xl">
          <UserPlus size={28} className="text-indigo-400" />
        </div>

        <button
          onClick={onClose}
          disabled={loading}
          aria-label="Close invitation dialog"
          className="text-slate-400 hover:text-white
            cursor-pointer disabled:opacity-50"
        >
          <X size={23} />
        </button>
      </div>

      {!invitation ? (
        <>
          <h2
            id="invite-title"
            className="text-2xl font-semibold mt-5"
          >
            Invite a team member
          </h2>

          <p className="text-slate-400 text-sm mt-2">
            Invite someone to collaborate in your workspace.
          </p>

          <form
            onSubmit={handleSubmit}
            className="space-y-5 mt-7"
          >
            <div>
              <label
                htmlFor="invite-email"
                className="block text-sm mb-2"
              >
                Email address
              </label>

              <input
                id="invite-email"
                type="email"
                placeholder="colleague@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                required
              />

              <p className="text-xs text-slate-500 mt-2">
                The recipient must have a WorkForge account.
              </p>
            </div>

            <div>
              <label
                htmlFor="invite-role"
                className="block text-sm mb-2"
              >
                Workspace role
              </label>

              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className={inputClass}
              >
                <option value="MEMBER">Member</option>

                {currentRole === "OWNER" && (
                  <option value="ADMIN">Admin</option>
                )}
              </select>

              <p className="text-xs text-slate-400 mt-2">
                {role === "ADMIN"
                  ? "Can manage workspace settings and ordinary members."
                  : "Can access workspace resources and collaborate."}
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center
                justify-center gap-2 bg-indigo-600
                hover:bg-indigo-500 rounded-lg py-3
                cursor-pointer disabled:opacity-50"
            >
              {loading && (
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />
              )}

              {loading
                ? "Generating invitation..."
                : "Generate invitation"}
            </button>
          </form>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 mt-6">
            <CheckCircle2
              size={24}
              className="text-green-400"
            />

            <h2
              id="invite-title"
              className="text-xl font-semibold"
            >
              Invitation ready!
            </h2>
          </div>

          <p className="text-sm text-slate-400 mt-3">
            Share this link privately with {invitation.email}.
          </p>

          <label
            htmlFor="invitation-link"
            className="block text-sm mt-6 mb-2"
          >
            Invitation link
          </label>

          <div className="flex gap-2">
            <input
              id="invitation-link"
              readOnly
              value={invitation.invitationLink}
              onFocus={(e) => e.target.select()}
              className={`${inputClass} min-w-0 text-sm`}
            />

            <button
              onClick={copyLink}
              aria-label="Copy invitation link"
              className="bg-indigo-600 hover:bg-indigo-500
                rounded-lg px-4 cursor-pointer"
            >
              <Copy size={20} />
            </button>
          </div>

          <p className="text-xs text-amber-300 mt-4">
            This invitation expires in 48 hours.
            Copy the link before closing this window.
          </p>

          <button
            onClick={onClose}
            className="w-full mt-6 border border-slate-700
              rounded-lg py-3 hover:bg-slate-800 cursor-pointer"
          >
            Done
          </button>
        </>
      )}
    </dialog>
  );
}