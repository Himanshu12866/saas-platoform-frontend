"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "@/store/authStore";

export default function AuthForm({ mode = "login" }) {
  const isRegister = mode === "register";

  const router = useRouter();

  const login = useAuthStore((state) => state.login);
  const register = useAuthStore((state) => state.register);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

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

    if (
      isRegister &&
      form.password !== form.confirmPassword
    ) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
        });

        toast.success("Account created successfully");
        router.replace("/login");
      } else {
        await login({
          email: form.email,
          password: form.password,
        });

        toast.success("Welcome to WorkForge!");
        router.replace("/dashboard");
      }
    } catch (error) {
      const response = error.response?.data;

      toast.error(
        response?.errors?.[0]?.message ||
        response?.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass = `w-full px-4 py-3 rounded-lg
    border border-slate-800 bg-slate-900
    text-white placeholder:text-slate-500
    outline-none focus:border-indigo-500
    focus:ring-2 focus:ring-indigo-500/20
    transition-all`;

  return (
    <div>
      <h1 className="text-3xl sm:text-4xl font-bold">
        {isRegister ? "Create your account" : "Welcome back"}
      </h1>

      <p className="text-slate-400 mt-3 mb-8">
        {isRegister
          ? "Start building something great together."
          : "Sign in to your WorkForge workspace."}
      </p>

      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        {isRegister && (
          <div>
            <label
              htmlFor="name"
              className="block text-sm mb-2"
            >
              Full name
            </label>

            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              value={form.name}
              onChange={handleChange}
              className={inputClass}
              minLength={2}
              maxLength={50}
              required
            />
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="block text-sm mb-2"
          >
            Email address
          </label>

          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            className={inputClass}
            required
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm mb-2"
          >
            Password
          </label>

          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={
                isRegister
                  ? "new-password"
                  : "current-password"
              }
              placeholder="Enter your password"
              value={form.password}
              onChange={handleChange}
              className={`${inputClass} pr-12`}
              minLength={isRegister ? 12 : 1}
              required
            />

            <button
              type="button"
              aria-label={
                showPassword ? "Hide password" : "Show password"
              }
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2
                -translate-y-1/2 text-slate-400 cursor-pointer"
            >
              {showPassword
                ? <EyeOff size={19} />
                : <Eye size={19} />}
            </button>
          </div>

          {isRegister && (
            <p className="text-xs text-slate-500 mt-2">
              Use at least 12 characters.
            </p>
          )}
        </div>

        {isRegister && (
          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-sm mb-2"
            >
              Confirm password
            </label>

            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={form.confirmPassword}
              onChange={handleChange}
              className={inputClass}
              required
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center
            gap-2 bg-indigo-600 hover:bg-indigo-500
            rounded-lg py-3 font-medium transition-colors
            cursor-pointer disabled:opacity-50
            disabled:cursor-not-allowed"
        >
          {loading && (
            <LoaderCircle size={20} className="animate-spin" />
          )}

          {loading
            ? "Please wait..."
            : isRegister
              ? "Create account"
              : "Sign in"}
        </button>
      </form>

      <p className="text-sm text-slate-400 text-center mt-7">
        {isRegister
          ? "Already have an account? "
          : "New to WorkForge? "}

        <Link
          href={isRegister ? "/login" : "/register"}
          className="text-indigo-400 hover:text-indigo-300
            font-medium"
        >
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}