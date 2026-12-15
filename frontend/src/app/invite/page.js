"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import {
  Layers,
  Mail,
  LoaderCircle,
  ShieldCheck,
  LogOut,
} from "lucide-react";

import toast from "react-hot-toast";

import { useAuthStore } from "@/store/authStore";
import { teamService } from "@/services/team.service";

// Read invitation token from URL fragment
const subscribe = (callback) => {
  window.addEventListener("hashchange", callback);

  return () => {
    window.removeEventListener("hashchange", callback);
  };
};

const getToken = () =>
  new URLSearchParams(
    window.location.hash.slice(1)
  ).get("token") || "";

const getServerToken = () => "";

export default function InvitationPage() {
  const router = useRouter();

  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const login = useAuthStore((state) => state.login);
  const logout = useAuthStore((state) => state.logout);

  const token = useSyncExternalStore(
    subscribe,
    getToken,
    getServerToken
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const validToken = /^[A-Za-z0-9_-]{64}$/.test(token);

  // Login without leaving the invitation page
  const handleLogin = async (event) => {
    event.preventDefault();

    if (busy) return;

    setBusy(true);

    try {
      await login({ email, password });

      setPassword("");

      toast.success("Signed in successfully");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Unable to sign in"
      );
    } finally {
      setBusy(false);
    }
  };

  // Switch account without losing the token
  const handleSwitchAccount = async () => {
    if (busy) return;

    setBusy(true);

    try {
      await logout();

      setEmail("");
      setPassword("");
    } catch {
      toast.error("Unable to switch account");
    } finally {
      setBusy(false);
    }
  };

  // Accept invitation
  const handleAccept = async () => {
    if (busy || !validToken) return;

    setBusy(true);

    try {
      const result = await teamService.acceptInvitation(
        token
      );

      toast.success(
        `You have joined ${result.workspaceName}`
      );

      router.replace(
        `/workspaces/${result.workspaceId}`
      );
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Unable to accept invitation"
      );
    } finally {
      setBusy(false);
    }
  };

  // Reject invitation
  const handleReject = async () => {
    if (busy || !validToken) return;

    if (!window.confirm("Reject this invitation?")) return;

    setBusy(true);

    try {
      await teamService.rejectInvitation(token);

      toast.success("Invitation rejected");

      router.replace("/dashboard");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        "Unable to reject invitation"
      );
    } finally {
      setBusy(false);
    }
  };

  const inputClass = `w-full bg-slate-950
    border border-slate-700 rounded-lg
    px-4 py-3 outline-none focus:border-indigo-500`;

  return (
    <main className="min-h-screen bg-slate-950
      text-white flex items-center justify-center p-6">

      <div className="w-full max-w-lg">

        {/* Branding */}
        <div className="flex items-center justify-center
          gap-3 mb-8">

          <Layers size={32} className="text-indigo-400" />

          <span className="text-2xl font-bold">
            WorkForge
          </span>
        </div>

        <div className="bg-slate-900 border
          border-slate-800 rounded-2xl p-7 sm:p-9">

          <div className="w-16 h-16 mx-auto bg-indigo-500/15
            rounded-2xl flex items-center justify-center">

            <Mail size={32} className="text-indigo-400" />
          </div>

          {!validToken ? (
            <div className="text-center">
              <h1 className="text-2xl font-bold mt-6">
                Invalid invitation link
              </h1>

              <p className="text-slate-400 text-sm mt-3">
                Ask your workspace administrator for a new link.
              </p>

              <button
                onClick={() =>
                  router.replace(
                    status === "authenticated"
                      ? "/dashboard"
                      : "/login"
                  )
                }
                className="mt-6 bg-indigo-600 rounded-lg
                  px-5 py-3 cursor-pointer"
              >
                Continue to WorkForge
              </button>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-bold
                text-center mt-6">
                You are invited!
              </h1>

              <p className="text-slate-400 text-center
                text-sm mt-3">
                Join your team and start collaborating
                on WorkForge.
              </p>

              {status === "authenticated" ? (
                <>
                  <div className="mt-7 p-4 border
                    border-slate-700 rounded-lg bg-slate-950">

                    <div className="flex items-center gap-3">
                      <ShieldCheck
                        size={24}
                        className="text-green-400"
                      />

                      <div className="min-w-0">
                        <p className="text-xs text-slate-400">
                          Signed in as
                        </p>

                        <p className="font-medium mt-1">
                          {user?.name}
                        </p>

                        <p className="text-sm text-slate-400
                          break-all">
                          {user?.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleAccept}
                    disabled={busy}
                    className="mt-6 w-full py-3 rounded-lg
                      bg-indigo-600 hover:bg-indigo-500
                      flex items-center justify-center gap-2
                      cursor-pointer disabled:opacity-50"
                  >
                    {busy && (
                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />
                    )}

                    Accept invitation
                  </button>

                  <button
                    onClick={handleReject}
                    disabled={busy}
                    className="mt-3 w-full py-3 rounded-lg
                      border border-slate-700 hover:bg-slate-800
                      cursor-pointer disabled:opacity-50"
                  >
                    Reject invitation
                  </button>

                  <button
                    onClick={handleSwitchAccount}
                    disabled={busy}
                    className="mt-6 mx-auto flex items-center
                      gap-2 text-sm text-indigo-400
                      hover:text-indigo-300 cursor-pointer
                      disabled:opacity-50"
                  >
                    <LogOut size={16} />
                    Switch account
                  </button>
                </>
              ) : (
                <form
                  onSubmit={handleLogin}
                  className="mt-7 space-y-5"
                >
                  <p className="text-sm text-indigo-300">
                    Sign in with the account that was invited.
                  </p>

                  <div>
                    <label
                      htmlFor="recipient-email"
                      className="block text-sm mb-2"
                    >
                      Email address
                    </label>

                    <input
                      id="recipient-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass}
                      placeholder="you@example.com"
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recipient-password"
                      className="block text-sm mb-2"
                    >
                      Password
                    </label>

                    <input
                      id="recipient-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={inputClass}
                      placeholder="Enter password"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 bg-indigo-600
                      hover:bg-indigo-500 rounded-lg
                      cursor-pointer disabled:opacity-50"
                  >
                    {busy ? "Signing in..." : "Sign in to continue"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        <p className="mt-7 text-center
          text-xs text-slate-500">
          WorkForge — Plan. Collaborate. Deliver.
        </p>
      </div>
    </main>
  );
}