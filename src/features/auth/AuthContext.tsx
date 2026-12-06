"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  fetchCurrentUser,
  fetchProjects,
  logoutUser,
} from "@/services/backendApiService";
import type { AuthUser, ProjectItem } from "@/types/api";

export interface AuthContextValue {
  user: AuthUser | null;
  projects: ProjectItem[];
  selectedProjectId: string | null;
  loading: boolean;
  setSelectedProjectId: (projectId: string | null) => void;
  setAuthenticatedUser: (user: AuthUser | null) => void;
  refreshSessionData: () => Promise<void>;
  refreshProjects: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  const refreshProjects = useCallback(async () => {
    try {
      const res = await fetchProjects();
      setProjects(res.items);
      setSelectedProjectId((prev) => {
        if (prev && res.items.some((p) => p.id === prev)) return prev;
        return res.items[0]?.id ?? null;
      });
    } catch {
      setProjects([]);
    }
  }, []);

  const refreshSessionData = useCallback(async () => {
    setLoading(true);
    try {
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
      await refreshProjects();
    } catch {
      setUser(null);
      setProjects([]);
      setSelectedProjectId(null);
    } finally {
      setLoading(false);
    }
  }, [refreshProjects]);

  useEffect(() => {
    void refreshSessionData();
  }, [refreshSessionData]);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local session state even if network request fails
    } finally {
      setUser(null);
      setProjects([]);
      setSelectedProjectId(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        projects,
        selectedProjectId,
        loading,
        setSelectedProjectId,
        setAuthenticatedUser: setUser,
        refreshSessionData,
        refreshProjects,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
