import { useEffect, useState } from "react";

export type DashboardPeriodPreference = "7d" | "30d" | "6m" | "12m";
export type ThemePreference = "light" | "dark";

export const SIDEBAR_KEY = "filsched-sidebar";
export const DASHBOARD_PERIOD_KEY = "filsched-dashboard-period";
export const THEME_KEY = "filsched-theme";

export const readTheme = (): ThemePreference =>
  localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";

export const applyTheme = (theme: ThemePreference) => {
  document.documentElement.classList.toggle("dark", theme === "dark");
  localStorage.setItem(THEME_KEY, theme);
  window.dispatchEvent(new Event("filsched-theme"));
};

export const useTheme = () => {
  const [theme, setTheme] = useState<ThemePreference>(readTheme);

  useEffect(() => {
    const sync = () => setTheme(readTheme());
    window.addEventListener("filsched-theme", sync);
    return () => window.removeEventListener("filsched-theme", sync);
  }, []);

  return [theme, applyTheme] as const;
};

export const readSidebarOpen = (): boolean =>
  localStorage.getItem(SIDEBAR_KEY) !== "collapsed";

export const readDashboardPeriod = (): DashboardPeriodPreference => {
  const stored = localStorage.getItem(DASHBOARD_PERIOD_KEY);
  if (stored === "7d" || stored === "30d" || stored === "6m" || stored === "12m") {
    return stored;
  }
  return "30d";
};
