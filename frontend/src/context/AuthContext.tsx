import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, getErrorMessage, tokenStore } from "../services/api";
import type { AccessTokenResponse, TokenResponse, User } from "../types";

interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  initializing: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: { full_name?: string; email?: string }) => Promise<User>;
  changePassword: (payload: { current_password: string; new_password: string }) => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      if (!tokenStore.getAccess() && !tokenStore.getRefresh()) {
        if (active) setInitializing(false);
        return;
      }
      try {
        const { data } = await api.get<User>("/auth/me");
        if (active) setUser(data);
      } catch {
        tokenStore.clear();
        if (active) setUser(null);
      } finally {
        if (active) setInitializing(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener("pdfmaster:auth-expired", onExpired);
    return () => window.removeEventListener("pdfmaster:auth-expired", onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const { data } = await api.post<TokenResponse>("/auth/login", { email, password });
      tokenStore.setFromResponse(data);
      setUser(data.user);
      return data.user;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Unable to sign in. Please try again."));
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    try {
      const { data } = await api.post<TokenResponse>("/auth/register", payload);
      tokenStore.setFromResponse(data);
      setUser(data.user);
      return data.user;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Unable to create your account. Please try again."));
    }
  }, []);

  const logout = useCallback(async () => {
    const refresh = tokenStore.getRefresh();
    try {
      if (refresh) await api.post("/auth/logout", { refresh_token: refresh });
    } catch {
      /* local sign-out must always succeed */
    } finally {
      tokenStore.clear();
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (payload: { full_name?: string; email?: string }) => {
    try {
      const { data } = await api.patch<User>("/users/me", payload);
      setUser(data);
      return data;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Unable to update your profile."));
    }
  }, []);

  const changePassword = useCallback(async (payload: { current_password: string; new_password: string }) => {
    try {
      const { data } = await api.post<AccessTokenResponse>("/users/me/password", payload);
      tokenStore.setFromResponse(data);
    } catch (error) {
      throw new Error(getErrorMessage(error, "Unable to change your password."));
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get<User>("/auth/me");
      setUser(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, initializing, login, register, logout, updateProfile, changePassword, refreshUser }),
    [user, initializing, login, register, logout, updateProfile, changePassword, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
