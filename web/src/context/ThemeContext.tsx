import React, { createContext, useContext, useEffect, useState } from "react";
import { ConfigProvider, theme as antdTheme } from "antd";

export type ThemePreference = "light" | "dark" | "system";

interface ThemeContextType {
  isDark: boolean;
  themePreference: ThemePreference;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: false,
  themePreference: "light",
  toggleTheme: () => {},
  setThemeMode: () => {},
});

const getSystemPrefersDark = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themePreference, setThemePreference] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem("bb_theme");
    if (saved === "dark" || saved === "light" || saved === "system") return saved;
    return "light";
  });

  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const isDark = themePreference === "system" ? systemDark : themePreference === "dark";

  useEffect(() => {
    localStorage.setItem("bb_theme", themePreference);
    if (isDark) {
      document.body.classList.add("dark-theme");
    } else {
      document.body.classList.remove("dark-theme");
    }
  }, [themePreference, isDark]);

  const toggleTheme = () =>
    setThemePreference((prev) => (prev === "dark" ? "light" : "dark"));
  const setThemeMode = (mode: ThemePreference) => setThemePreference(mode);

  return (
    <ThemeContext.Provider value={{ isDark, themePreference, toggleTheme, setThemeMode }}>
      <ConfigProvider
        theme={{
          algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
          token: {
            colorPrimary: "#172554",
            colorInfo: "#2563EB",
            colorSuccess: "#14B8A6",
            borderRadius: 10,
            fontFamily: "'Inter', 'Poppins', system-ui, sans-serif",
          },
        }}
      >
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
