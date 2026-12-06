"use client";

import { KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { AuthCardLayout } from "@/components/auth/AuthCardLayout";
import { ApiClientError } from "@/lib/apiClient";
import { forgotPassword } from "@/services/backendApiService";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmittedNote(null);
    setSubmitting(true);

    try {
      const res = await forgotPassword({ email: email.trim() });
      setSubmittedNote(
        res.emailDeliveryConfigured
          ? "Check your inbox for password reset instructions."
          : "If an account exists for that email, a single-use expiring reset token was generated and hashed securely. Note: outbound email delivery is not configured in Stage 4."
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to process password reset request.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title="Reset your password"
      subtitle="Enter your account email to generate a single-use, time-limited password reset token."
      footer={
        <>
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-medium text-[#2F6BFF] hover:text-white"
          >
            Back to Sign in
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

        {submittedNote ? (
          <div
            role="status"
            className="rounded-xl border border-[#2F6BFF]/30 bg-[#2F6BFF]/10 px-3.5 py-3 text-[13px] leading-relaxed text-blue-200"
          >
            {submittedNote}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="forgot-email"
            className="block text-[12.5px] font-medium text-[#8C8C8C]"
          >
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="developer@company.com"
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
            <KeyRound className="h-4 w-4" />
          )}
          <span>{submitting ? "Generating..." : "Request reset token"}</span>
        </button>

        <div className="text-center text-[12.5px] text-[#6E6E6E]">
          Have a reset token?{" "}
          <Link href="/reset-password" className="text-[#8C8C8C] hover:text-white">
            Enter reset token →
          </Link>
        </div>
      </form>
    </AuthCardLayout>
  );
}
