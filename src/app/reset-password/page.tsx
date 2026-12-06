"use client";

import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import { ApiClientError } from "@/lib/apiClient";
import { resetPassword } from "@/services/backendApiService";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get("token") ?? "";

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await resetPassword({ token: token.trim(), newPassword });
      setCompleted(true);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to reset password.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (completed) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <p className="text-[14px] text-white">
          Your password has been updated and active sessions were revoked.
        </p>
        <Link
          href="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] text-[14px] font-medium text-white"
        >
          Sign in with new password
        </Link>
      </div>
    );
  }

  return (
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
          htmlFor="reset-token"
          className="block text-[12.5px] font-medium text-[#8C8C8C]"
        >
          Reset token
        </label>
        <input
          id="reset-token"
          type="text"
          required
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Paste your single-use reset token"
          className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 font-mono text-[13px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="reset-password"
          className="block text-[12.5px] font-medium text-[#8C8C8C]"
        >
          New password
        </label>
        <input
          id="reset-password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="At least 8 characters with letters & numbers"
          className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 text-[14px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] text-[14px] font-medium text-white shadow-[0_8px_24px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ShieldCheck className="h-4 w-4" />
        )}
        <span>{submitting ? "Updating..." : "Reset password"}</span>
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthCardLayout
      title="Set a new password"
      subtitle="Provide your single-use reset token and choose a new strong password."
      footer={
        <Link
          href="/login"
          className="font-medium text-[#2F6BFF] hover:text-white"
        >
          Return to Sign in
        </Link>
      }
    >
      <Suspense fallback={<div className="h-40" />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthCardLayout>
  );
}
