"use client";

import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthRequiredGate } from "@/components/auth/AuthRequiredGate";
import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import { changePassword } from "@/services/backendApiService";

export function ChangePasswordPanel() {
  const { user, loading } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (loading) {
    return (
      <GlassCard className="flex items-center gap-3 p-6 text-[13.5px] text-[#8C8C8C]">
        <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
        <span>Loading account settings...</span>
      </GlassCard>
    );
  }

  if (!user) {
    return (
      <AuthRequiredGate
        title="Sign in to manage account security"
        description="Authenticate with your MASTER_API account to view your profile and update your password."
      />
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setSuccessMessage(
        "Password updated. Prior refresh sessions have been revoked and your current session rotated."
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to update password.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <GlassCard className="p-6">
        <h2 className="text-[16px] font-semibold text-white">
          Authenticated Identity
        </h2>
        <p className="mt-1 text-[13px] text-[#8C8C8C]">
          Verified via your HttpOnly session cookie.
        </p>
        <dl className="mt-5 space-y-3 text-[13px]">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <dt className="text-[#8C8C8C]">Name</dt>
            <dd className="font-medium text-white">{user.name}</dd>
          </div>
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
            <dt className="text-[#8C8C8C]">Email</dt>
            <dd className="font-mono text-[12.5px] text-white">{user.email}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-[#8C8C8C]">User ID</dt>
            <dd className="font-mono text-[12px] text-[#8C8C8C]">{user.id}</dd>
          </div>
        </dl>
      </GlassCard>

      <GlassCard className="p-6">
        <div className="flex items-center gap-2.5">
          <KeyRound className="h-4 w-4 text-[#2F6BFF]" />
          <h2 className="text-[16px] font-semibold text-white">
            Change Password
          </h2>
        </div>
        <p className="mt-1 text-[13px] text-[#8C8C8C]">
          Verify your current password before setting a new one.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-[13px] text-rose-200"
            >
              {errorMessage}
            </div>
          ) : null}

          {successMessage ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="settings-current-pw"
              className="block text-[12.5px] font-medium text-[#8C8C8C]"
            >
              Current password
            </label>
            <input
              id="settings-current-pw"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 text-[14px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-new-pw"
              className="block text-[12.5px] font-medium text-[#8C8C8C]"
            >
              New password
            </label>
            <input
              id="settings-new-pw"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars with letters & numbers"
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 text-[14px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-5 text-[13.5px] font-medium text-white shadow-[0_8px_20px_rgba(47,107,255,0.25)] transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{submitting ? "Updating..." : "Update password"}</span>
          </button>
        </form>
      </GlassCard>
    </div>
  );
}
