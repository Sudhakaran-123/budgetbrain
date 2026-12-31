import React, { createContext, useContext, useEffect, useState } from "react";
import request from "../utils/request";
import { useTheme, ThemePreference } from "./ThemeContext";

export interface User {
  uid: string;
  _id?: string;
  email: string;
  fullName: string;
  currency?: string;
  dateFormat?: string;
  timezone?: string;
  language?: string;
  theme?: string;
  notificationsEnabled?: boolean;
  aiConsent?: boolean;
  role?: string;
  isActive?: boolean;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  login: (userData: User, accessToken: string, refreshToken: string) => void;
  logout: () => void;
  updateUser: (updatedData: Partial<User>) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoggedIn: false,
  isAdmin: false,
  isLoading: true,
  login: () => {},
  logout: () => {},
  updateUser: () => {},
  refreshUser: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setThemeMode } = useTheme();
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return !!localStorage.getItem("accessToken");
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      setUser(null);
      setIsLoggedIn(false);
      setIsLoading(false);
      return;
    }

    try {
      const res = await request.get("/server/api/auth/me");
      if (res.data?.status && res.data?.payload?.user) {
        const u = res.data.payload.user;
        const normalizedUser: User = {
          ...u,
          uid: u.uid || u._id,
          _id: u._id || u.uid,
        };
        setUser(normalizedUser);
        localStorage.setItem("user", JSON.stringify(normalizedUser));
        setIsLoggedIn(true);
        if (
          normalizedUser.theme === "light" ||
          normalizedUser.theme === "dark" ||
          normalizedUser.theme === "system"
        ) {
          setThemeMode(normalizedUser.theme as ThemePreference);
        }
      }
    } catch (err: any) {
      if (err?.response?.status === 401) {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("uid");
        localStorage.removeItem("user");
        setUser(null);
        setIsLoggedIn(false);
      } else {
        console.warn("Could not load current user profile:", err);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = (userData: User, accessToken: string, refreshToken: string) => {
    const normalizedUser: User = {
      ...userData,
      uid: userData.uid || userData._id || "",
      _id: userData._id || userData.uid || "",
    };
    localStorage.setItem("accessToken", accessToken);
    localStorage.setItem("refreshToken", refreshToken);
    localStorage.setItem("uid", normalizedUser.uid);
    localStorage.setItem("user", JSON.stringify(normalizedUser));
    setUser(normalizedUser);
    setIsLoggedIn(true);
    if (
      normalizedUser.theme === "light" ||
      normalizedUser.theme === "dark" ||
      normalizedUser.theme === "system"
    ) {
      setThemeMode(normalizedUser.theme as ThemePreference);
    }
  };

  const logout = async () => {
    try {
      await request.post("/server/api/auth/logout").catch(() => {});
    } catch {}
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("uid");
    localStorage.removeItem("user");
    setUser(null);
    setIsLoggedIn(false);
  };

  const updateUser = (updatedData: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedData };
      localStorage.setItem("user", JSON.stringify(updated));
      return updated;
    });
  };

  const isAdmin = isLoggedIn && user?.role === "admin";

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn,
        isAdmin,
        isLoading,
        login,
        logout,
        updateUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
