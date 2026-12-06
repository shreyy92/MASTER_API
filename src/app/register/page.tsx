"use client";

import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import { registerUser } from "@/services/backendApiService";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshSessionData } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await registerUser({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      await refreshSessionData();
      router.push("/keys");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to create account right now.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title="Create your MASTER_API account"
      subtitle="A default starter project is provisioned automatically so you can generate API keys right away."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-[#2F6BFF] hover:text-white"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[13px] text-rose-200"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="reg-name"
            className="block text-[12.5px] font-medium text-[#8C8C8C]"
          >
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            minLength={2}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 text-[14px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-email"
            className="block text-[12.5px] font-medium text-[#8C8C8C]"
          >
            Work email
          </label>
          <input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="developer@company.com"
            className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 text-[14px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reg-password"
            className="block text-[12.5px] font-medium text-[#8C8C8C]"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters with letters & numbers"
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 pl-3.5 pr-11 text-[14px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-[#6E6E6E] hover:text-white"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          <p className="text-[11.5px] text-[#6E6E6E]">
            Minimum 8 characters including at least one letter and one number.
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] text-[14px] font-medium text-white shadow-[0_8px_24px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          <span>{submitting ? "Creating account..." : "Create account"}</span>
        </button>
      </form>
    </AuthCardLayout>
  );
}
