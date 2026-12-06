"use client";

import {
  Check,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { AuthRequiredGate } from "@/components/auth/AuthRequiredGate";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import {
  createProject,
  deleteProject,
  updateProject,
} from "@/services/backendApiService";
import type { ProjectItem } from "@/types/api";

export function ProjectsWorkspace() {
  const {
    user,
    projects,
    selectedProjectId,
    setSelectedProjectId,
    refreshProjects,
    loading,
  } = useAuth();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (loading) {
    return (
      <GlassCard className="flex items-center gap-3 p-6 text-[13.5px] text-[#8C8C8C]">
        <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
        <span>Loading projects...</span>
      </GlassCard>
    );
  }

  if (!user) {
    return (
      <AuthRequiredGate
        title="Sign in to manage projects"
        description="Projects isolate your MASTER_API access keys and environments. Sign in or create an account to manage your own projects."
      />
    );
  }

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFeedback(null);
    setCreating(true);
    try {
      const created = await createProject({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      setName("");
      setDescription("");
      await refreshProjects();
      setSelectedProjectId(created.id);
      setFeedback(`Project "${created.name}" created.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to create project."
      );
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (project: ProjectItem) => {
    setEditingId(project.id);
    setEditName(project.name);
    setEditDescription(project.description ?? "");
    setErrorMessage(null);
    setFeedback(null);
  };

  const handleSaveEdit = async (id: string) => {
    setErrorMessage(null);
    setSavingEdit(true);
    try {
      await updateProject(id, {
        name: editName.trim(),
        description: editDescription.trim() || null,
      });
      setEditingId(null);
      await refreshProjects();
      setFeedback("Project updated.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to update project."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (project: ProjectItem) => {
    setErrorMessage(null);
    setFeedback(null);
    setDeletingId(project.id);
    try {
      await deleteProject(project.id);
      await refreshProjects();
      setFeedback(`Project "${project.name}" deleted.`);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to delete project."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Projects
        </h1>
        <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
          Create and organize owned projects to scope your MASTER_API keys.
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200"
        >
          {errorMessage}
        </div>
      ) : null}

      {feedback ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-[13px] text-emerald-200"
        >
          {feedback}
        </div>
      ) : null}

      {/* Create Project Form */}
      <GlassCard className="p-5">
        <h2 className="text-[15px] font-semibold text-white">New Project</h2>
        <form
          onSubmit={handleCreate}
          className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-[1fr_1.4fr_auto]"
        >
          <input
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name (e.g. Production Gateway)"
            aria-label="Project name"
            className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 text-[13.5px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
          />
          <input
            type="text"
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description"
            aria-label="Project description"
            className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 px-3.5 text-[13.5px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={creating}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 text-[13.5px] font-medium text-white shadow-[0_6px_20px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>Create project</span>
          </button>
        </form>
      </GlassCard>

      {/* Project List */}
      {projects.length === 0 ? (
        <GlassCard className="p-8 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="mt-3 text-[14px] text-white">No projects found</p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            Create your first project above to begin issuing MASTER_API keys.
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const isSelected = project.id === selectedProjectId;
            const isEditing = editingId === project.id;

            return (
              <GlassCard key={project.id} className="flex flex-col justify-between p-5">
                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#0E0E0E]/80 px-3 text-[14px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Description"
                      className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#0E0E0E]/80 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(project.id)}
                        className="rounded-lg bg-[#2F6BFF] px-3 py-1.5 text-[12.5px] font-medium text-white"
                      >
                        {savingEdit ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-white/[0.08] px-3 py-1.5 text-[12.5px] text-[#8C8C8C]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-[16px] font-semibold text-white">
                            {project.name}
                          </h3>
                          {isSelected ? (
                            <StatusBadge tone="info" label="Active" mono={false} />
                          ) : null}
                        </div>
                        <p className="mt-1 text-[13px] text-[#8C8C8C]">
                          {project.description || "No description provided."}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-[#8C8C8C]">
                        {project.apiKeyCount} keys
                      </span>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedProjectId(project.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12px] text-white hover:border-[#5A4CF5]/40"
                        >
                          <Check className="h-3.5 w-3.5 text-[#2F6BFF]" />
                          <span>{isSelected ? "Selected" : "Use project"}</span>
                        </button>
                        <Link
                          href="/keys"
                          className="text-[12px] font-medium text-[#2F6BFF] hover:text-white"
                        >
                          View keys →
                        </Link>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit ${project.name}`}
                          onClick={() => startEdit(project)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.07] text-[#8C8C8C] hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === project.id}
                          aria-label={`Delete ${project.name}`}
                          onClick={() => handleDelete(project)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.07] text-[#8C8C8C] hover:border-rose-400/30 hover:text-rose-300 disabled:opacity-50"
                        >
                          {deletingId === project.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
