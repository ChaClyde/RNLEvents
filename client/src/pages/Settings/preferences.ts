export type DashboardPeriodPreference = "7d" | "30d" | "6m" | "12m";

export const SIDEBAR_KEY = "filsched-sidebar";
export const DASHBOARD_PERIOD_KEY = "filsched-dashboard-period";

export const readSidebarOpen = (): boolean =>
  localStorage.getItem(SIDEBAR_KEY) !== "collapsed";

export const readDashboardPeriod = (): DashboardPeriodPreference => {
  const stored = localStorage.getItem(DASHBOARD_PERIOD_KEY);
  if (stored === "7d" || stored === "30d" || stored === "6m" || stored === "12m") {
    return stored;
  }
  return "30d";
};
