"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { UserRound, ShieldAlert, Trash2, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "@/store/authStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { accountService } from "@/services/account.service";

export default function AccountSettings() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const pendingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);

  const ownedWorkspaces = workspaces.filter((workspace) => workspace.role === "OWNER");
  const confirmed = confirmation === "DELETE" && Boolean(password.length);

  const cancel = () => {
    if (pendingRef.current) return;
    setOpen(false);
    setPassword("");
    setConfirmation("");
  };

  const handleDelete = async (event) => {
    event.preventDefault();
    if (!user || !accessToken || !confirmed || pendingRef.current) return;

    pendingRef.current = true;
    setPending(true);
    let deleted = false;

    try {
      await accountService.deleteAccount({ password, confirmation }, accessToken);
      deleted = true;
      useAuthStore.getState().clearAuth();
      useWorkspaceStore.getState().reset();
      setPassword("");
      setConfirmation("");
      toast.success("Your account has been deleted");
    } catch (error) {
      toast.error(
        error.response?.data?.errors?.[0]?.message ||
        error.response?.data?.message ||
        "Unable to delete your account"
      );
    } finally {
      pendingRef.current = false;
      setPending(false);
    }

    if (deleted) {
      // The server has revoked all refresh sessions and cleared our cookie.
      // Hard navigation resets the in-memory auth and workspace stores.
      window.location.replace("/login");
    }
  };

  if (!user) {
    return (
      <div className="text-sm text-slate-400">
        <Link className="text-indigo-400 hover:underline" href="/login">
          Sign in
        </Link>
        {" "}to manage your account.
      </div>
    );
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-3">
        <UserRound size={30} className="text-indigo-400" />
        <h1 className="text-3xl font-bold text-white">Account settings</h1>
      </div>

      <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="text-xl font-semibold text-white">Profile</h2>
        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-400">Name</dt>
            <dd className="mt-1 break-words text-white">{user.name}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-400">Email</dt>
            <dd className="mt-1 break-words text-white">{user.email}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-8 rounded-xl border border-red-500/30 bg-slate-900 p-6">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-red-400">
          <ShieldAlert size={22} />
          Danger Zone
        </h2>
        <h3 className="mt-4 font-medium text-white">Delete account</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Your login identity will be removed, all sessions revoked, and your
          workspace memberships deleted. Your shared task and comment history
          will remain under the name Deleted user. This action cannot be undone.
        </p>

        {ownedWorkspaces.length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300">
            <p>Delete the workspaces you own before deleting your account.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {ownedWorkspaces.map((workspace) => (
                <li key={workspace._id}>{workspace.name}</li>
              ))}
            </ul>
            <Link href="/dashboard" className="mt-3 inline-block underline">
              Go to your workspaces
            </Link>
          </div>
        )}

        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10"
          >
            <Trash2 size={16} />
            Delete my account
          </button>
        ) : (
          <form onSubmit={handleDelete} className="mt-5 space-y-4 rounded-lg border border-red-500/20 bg-red-500/5 p-4">
            <label className="block text-sm text-slate-300">
              Current password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                disabled={pending}
                required
                className="mt-2 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-red-400 disabled:opacity-50"
              />
            </label>
            <label className="block text-sm text-slate-300">
              Type DELETE to confirm
              <input
                type="text"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={pending}
                required
                className="mt-2 block w-full rounded-lg border border-red-500/40 bg-slate-950 px-3 py-2 text-white outline-none focus:border-red-400 disabled:opacity-50"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={!confirmed || !accessToken || pending}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
              >
                {pending && <LoaderCircle size={16} className="animate-spin" />}
                {pending ? "Deleting account..." : "Permanently delete account"}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={cancel}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
