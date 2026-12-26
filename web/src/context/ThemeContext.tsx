import React, { createContext, useContext, useEffect, useState } from "react";
import { ConfigProvider, theme as antdTheme } from "antd";

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
  setThemeMode: (mode: "light" | "dark") => void;
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: false,
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDark, setIsDark] = useState<boolean>(() => {
    return localStorage.getItem("bb_theme") === "dark";
  });

  useEffect(() => {
    localStorage.setItem("bb_theme", isDark ? "dark" : "light");
    if (isDark) {
      document.body.classList.add("dark-theme");
    } else {
      document.body.classList.remove("dark-theme");
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);
  const setThemeMode = (mode: "light" | "dark") => setIsDark(mode === "dark");

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, setThemeMode }}>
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
