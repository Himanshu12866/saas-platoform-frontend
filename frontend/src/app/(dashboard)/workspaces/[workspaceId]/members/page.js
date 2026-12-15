"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import {
  Users,
  UserPlus,
  Trash2,
  LoaderCircle,
  Lock,
  Mail,
} from "lucide-react";

import toast from "react-hot-toast";

import { useAuthStore } from "@/store/authStore";
import { workspaceService } from "@/services/workspace.service";
import { teamService } from "@/services/team.service";

import InviteMemberModal from
  "@/components/workspace/InviteMemberModal";

const roleStyles = {
  OWNER: "bg-indigo-500/15 text-indigo-300",
  ADMIN: "bg-amber-500/15 text-amber-300",
  MEMBER: "bg-emerald-500/15 text-emerald-300",
};

function TeamManagement({ workspaceId }) {
  const user = useAuthStore((state) => state.user);

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [tab, setTab] = useState("members");
  const [showInvite, setShowInvite] = useState(false);
  const [busy, setBusy] = useState(false);

  // Load workspace, members and permitted invitations
  useEffect(() => {
    let active = true;

    const loadTeam = async () => {
      try {
        const workspace = await workspaceService.getById(
          workspaceId
        );

        const canManage = ["OWNER", "ADMIN"].includes(
          workspace.role
        );

        const [members, invitations] = await Promise.all([
          workspaceService.getMembers(workspaceId),

          canManage
            ? teamService.getInvitations(workspaceId)
            : Promise.resolve([]),
        ]);

        if (active) {
          setData({ workspace, members, invitations });
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
            "Unable to load team members"
          );
        }
      }
    };

    loadTeam();

    return () => {
      active = false;
    };
  }, [workspaceId, attempt]);

  if (error) {
    return (
      <div>
        <p className="text-red-400">{error}</p>

        <button
          onClick={() => {
            setError("");
            setAttempt((previous) => previous + 1);
          }}
          className="mt-4 bg-indigo-600 px-4 py-2
            rounded-lg cursor-pointer"
        >
          Try again
        </button>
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

  const { workspace, members, invitations } = data;

  const isOwner = workspace.role === "OWNER";
  const isAdmin = workspace.role === "ADMIN";
  const canManage = isOwner || isAdmin;

  const canRemove = (member) => {
    if (member.role === "OWNER") return false;

    if (member.user?._id === user?.id) return false;

    if (isOwner) return true;

    return isAdmin && member.role === "MEMBER";
  };

  // Change role
  const handleRoleChange = async (memberId, role) => {
    if (busy || !isOwner) return;

    setBusy(true);

    try {
      const updated = await teamService.updateRole(
        workspaceId,
        memberId,
        role
      );

      setData((previous) => ({
        ...previous,
        members: previous.members.map((member) =>
          member.id === memberId ? updated : member
        ),
      }));

      toast.success("Member role updated");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
        "Unable to update role"
      );
    } finally {
      setBusy(false);
    }
  };

  // Remove member
  const handleRemove = async (member) => {
    if (busy || !canRemove(member)) return;

    const confirmed = window.confirm(
      `Remove ${member.user?.name || "this user"} from the workspace?`
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      await teamService.removeMember(
        workspaceId,
        member.id
      );

      setData((previous) => ({
        ...previous,
        members: previous.members.filter(
          (item) => item.id !== member.id
        ),
      }));

      toast.success("Member removed successfully");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
        "Unable to remove member"
      );
    } finally {
      setBusy(false);
    }
  };

  // Update invitation list after creation
  const handleInvitationCreated = (invitation) => {
    setData((previous) => ({
      ...previous,

      invitations: [
        {
          _id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          expiresAt: invitation.expiresAt,
        },

        ...previous.invitations.filter(
          (item) =>
            item._id !== invitation.id &&
            item.email !== invitation.email
        ),
      ],
    }));
  };

  // Revoke invitation
  const handleRevoke = async (invitation) => {
    if (
      busy ||
      !canManage ||
      (isAdmin && invitation.role !== "MEMBER")
    ) {
      return;
    }

    if (!window.confirm("Revoke this invitation?")) return;

    setBusy(true);

    try {
      await teamService.revokeInvitation(
        workspaceId,
        invitation._id
      );

      setData((previous) => ({
        ...previous,

        invitations: previous.invitations.filter(
          (item) => item._id !== invitation._id
        ),
      }));

      toast.success("Invitation revoked");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
        "Unable to revoke invitation"
      );
    } finally {
      setBusy(false);
    }
  };

  const tabClass = (name) =>
    `pb-3 text-sm font-medium cursor-pointer ${
      tab === name
        ? "text-indigo-400 border-b-2 border-indigo-500"
        : "text-slate-400 hover:text-white"
    }`;

  return (
    <div>
      {/* Page heading */}
      <div className="flex flex-col sm:flex-row
        sm:items-center justify-between gap-5">

        <div>
          <div className="flex items-center gap-3">
            <Users size={30} className="text-indigo-400" />

            <h1 className="text-3xl font-bold">
              Team members
            </h1>
          </div>

          <p className="text-slate-400 mt-3">
            Manage the people in {workspace.name}.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setShowInvite(true)}
            disabled={busy}
            className="flex items-center justify-center gap-2
              bg-indigo-600 hover:bg-indigo-500
              rounded-lg px-5 py-3 text-sm cursor-pointer
              disabled:opacity-50"
          >
            <UserPlus size={18} />
            Invite member
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-7 mt-9
        border-b border-slate-800">

        <button
          className={tabClass("members")}
          onClick={() => setTab("members")}
        >
          Members ({members.length})
        </button>

        {canManage && (
          <button
            className={tabClass("invitations")}
            onClick={() => setTab("invitations")}
          >
            Pending invitations ({invitations.length})
          </button>
        )}
      </div>

      {/* Members table */}
      {tab === "members" && (
        <div className="mt-6 bg-slate-900 border
          border-slate-800 rounded-xl overflow-x-auto">

          <table className="w-full text-left min-w-[650px]">
            <thead className="text-xs uppercase
              text-slate-400 bg-slate-950/50">

              <tr>
                <th className="p-5">Member</th>
                <th className="p-5">Role</th>
                <th className="p-5">Joined on</th>
                <th className="p-5">Actions</th>
              </tr>
            </thead>

            <tbody>
              {members.map((member) => (
                <tr
                  key={member.id}
                  className="border-t border-slate-800"
                >
                  <td className="p-5">
                    <div className="flex items-center gap-3">

                      <div className="w-10 h-10 rounded-full
                        bg-indigo-600 shrink-0 flex
                        items-center justify-center font-medium">

                        {member.user?.name
                          ?.slice(0, 2)
                          .toUpperCase() || "?"}
                      </div>

                      <div>
                        <p className="text-sm font-medium">
                          {member.user?.name || "Unavailable user"}

                          {member.user?._id === user?.id && (
                            <span className="text-slate-500 ml-2">
                              (You)
                            </span>
                          )}
                        </p>

                        <p className="text-xs text-slate-400 mt-1">
                          {member.user?.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Role control */}
                  <td className="p-5">
                    {isOwner && member.role !== "OWNER" ? (
                      <select
                        aria-label={`Role of ${member.user?.name}`}
                        value={member.role}
                        disabled={busy}
                        onChange={(e) =>
                          handleRoleChange(
                            member.id,
                            e.target.value
                          )
                        }
                        className="bg-slate-950 border
                          border-slate-700 rounded-lg
                          px-3 py-2 text-xs cursor-pointer"
                      >
                        <option value="MEMBER">Member</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    ) : (
                      <span
                        className={`text-xs px-3 py-1.5
                          rounded-md ${roleStyles[member.role] || ""}`}
                      >
                        {member.role}
                      </span>
                    )}
                  </td>

                  <td className="p-5 text-sm text-slate-400">
                    {new Date(
                      member.joinedAt
                    ).toLocaleDateString("en-IN")}
                  </td>

                  <td className="p-5">
                    {canRemove(member) ? (
                      <button
                        title="Remove member"
                        aria-label={`Remove ${member.user?.name}`}
                        disabled={busy}
                        onClick={() => handleRemove(member)}
                        className="p-2 rounded-lg text-red-400
                          hover:bg-red-500/10 cursor-pointer
                          disabled:opacity-50"
                      >
                        <Trash2 size={17} />
                      </button>
                    ) : (
                      <Lock size={16} className="text-slate-600" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pending invitations */}
      {tab === "invitations" && canManage && (
        <div className="mt-6 space-y-4">

          {invitations.length === 0 ? (
            <div className="border border-dashed
              border-slate-700 rounded-xl py-14
              text-center">

              <Mail
                size={35}
                className="mx-auto text-slate-600"
              />

              <p className="mt-4 font-medium">
                No pending invitations
              </p>

              <p className="mt-2 text-sm text-slate-400">
                New invitations will appear here.
              </p>
            </div>
          ) : (
            invitations.map((invitation) => (
              <div
                key={invitation._id}
                className="bg-slate-900 border border-slate-800
                  rounded-xl p-5 flex flex-wrap items-center
                  justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="bg-indigo-500/15 p-3 rounded-lg">
                    <Mail size={20} className="text-indigo-400" />
                  </div>

                  <div>
                    <p className="text-sm font-medium">
                      {invitation.email}
                    </p>

                    <p className="text-xs text-slate-400 mt-1">
                      Expires:{" "}
                      {new Date(
                        invitation.expiresAt
                      ).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                <span
                  className={`px-3 py-1.5 rounded-md
                    text-xs ${roleStyles[invitation.role] || ""}`}
                >
                  {invitation.role}
                </span>

                {(isOwner ||
                  (isAdmin && invitation.role === "MEMBER")) && (
                  <button
                    disabled={busy}
                    onClick={() => handleRevoke(invitation)}
                    className="text-red-400 text-sm px-3 py-2
                      hover:bg-red-500/10 rounded-lg
                      cursor-pointer disabled:opacity-50"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Invitation modal */}
      {showInvite && canManage && (
        <InviteMemberModal
          workspaceId={workspaceId}
          currentRole={workspace.role}
          onCreated={handleInvitationCreated}
          onClose={() => setShowInvite(false)}
        />
      )}
    </div>
  );
}

export default function MembersPage() {
  const { workspaceId } = useParams();

  return (
    <TeamManagement
      key={workspaceId}
      workspaceId={workspaceId}
    />
  );
}