import { ChangePasswordPanel } from "@/features/auth/ChangePasswordPanel";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Settings
        </h1>
        <p className="mt-1 text-[14px] text-[#8C8C8C]">
          Manage your authenticated account profile and password security.
        </p>
      </div>
      <ChangePasswordPanel />
    </div>
  );
}
