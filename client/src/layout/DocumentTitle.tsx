import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const PAGE_TITLES: { path: string; label: string }[] = [
  { path: "/login", label: "Login" },
  { path: "/calendar", label: "Schedule Calendar" },
  { path: "/profile", label: "Profile" },
  { path: "/roles", label: "Roles List" },
  { path: "/offices", label: "Office List" },
  { path: "/users", label: "User List" },
  { path: "/venues", label: "Venue List" },
  { path: "/events", label: "Event List" },
  { path: "/vehicle-maintenance", label: "Vehicle Maintenance" },
  { path: "/vehicle-list", label: "Vehicle List" },
  { path: "/vehicles", label: "Vehicle List" },
  { path: "/drivers", label: "Driver List" },
  { path: "/trips", label: "Trip List" },
  { path: "/event-bookings", label: "Event Booking List" },
  { path: "/vehicle-bookings", label: "Trip Booking List" },
  { path: "/approvals/venues", label: "Venue Approvals" },
  { path: "/approvals/vehicles", label: "Vehicle Approvals" },
  { path: "/reports/events", label: "Event Reports" },
  { path: "/reports/vehicles", label: "Vehicle Reports" },
  { path: "/reports/drivers", label: "Driver Reports" },
  { path: "/reports/vehicle-usage", label: "Vehicle Usage" },
  { path: "/reports", label: "Reports & Analytics" },
  { path: "/booking-history", label: "Booking History" },
  { path: "/audit-logs", label: "Activity Logs" },
  { path: "/logs", label: "Activity Logs" },
  { path: "/messenger", label: "Messenger" },
  { path: "/announcements", label: "Announcements" },
  { path: "/settings", label: "System Settings" },
  { path: "/trash-bin", label: "Trash Bin" },
  { path: "/", label: "Dashboard" },
];

export const pageLabelFor = (pathname: string) => {
  const match = PAGE_TITLES.find(
    (page) => pathname === page.path || (page.path !== "/" && pathname.startsWith(`${page.path}/`)),
  );

  return match?.label ?? "";
};

const DocumentTitle = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const label = pageLabelFor(pathname);
    document.title = label ? `FilSched - ${label}` : "FilSched";
  }, [pathname]);

  return null;
};

export default DocumentTitle;
