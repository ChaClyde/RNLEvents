import { Link } from "react-router-dom";
import { BarChart3, Car, Gauge, UserRound } from "lucide-react";
import { Permission } from "../../permissions";
import { usePermissions } from "../../hooks/usePermissions";
import { bannerClass, cardClass } from "./reportStyles";

const moduleCardClass =
  "stat-card group rounded-[20px] border-l-[7px] bg-white p-6 shadow-[0_6px_10px_rgba(0,0,0,0.22)] transition hover:-translate-y-0.5";

const iconWrapClass =
  "stat-icon flex h-10 w-10 items-center justify-center rounded-lg bg-[#E6E6E6] text-[#1B3A80]";

const ReportsHubPage = () => {
  const { canAny } = usePermissions();
  const canEvents = canAny([
    Permission.REPORTS_VIEW_EVENT,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OFFICE,
  ]);
  const canVehicles = canAny([
    Permission.REPORTS_VIEW_VEHICLE,
    Permission.REPORTS_VIEW_ALL,
    Permission.REPORTS_VIEW_OFFICE,
  ]);

  return (
    <div className="space-y-6">
      <header className={bannerClass}>
        <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
          Reports
        </p>
        <h1 className="mt-1 text-2xl font-bold">Reports & Analytics</h1>
        <p className="mt-1 text-sm text-white/80">
          Choose a report module authorized for your role.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {canEvents && (
          <Link
            to="/reports/events"
            className={`${moduleCardClass} border-l-[var(--stat-4)]`}
            style={{ "--stat-edge": "var(--stat-4)" } as React.CSSProperties}
          >
            <div className={iconWrapClass}>
              <BarChart3 className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#002583]">
              Event Reports
            </h2>
            <p className="mt-2 text-sm text-[#5B6678]">
              Daily, weekly, and monthly event reports by department and venue.
            </p>
          </Link>
        )}
        {canVehicles && (
          <Link
            to="/reports/vehicles"
            className={`${moduleCardClass} border-l-[var(--stat-5)]`}
            style={{ "--stat-edge": "var(--stat-5)" } as React.CSSProperties}
          >
            <div className={iconWrapClass}>
              <Car className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#002583]">
              Vehicle Reports
            </h2>
            <p className="mt-2 text-sm text-[#5B6678]">
              Daily, weekly, monthly, and yearly trip reports.
            </p>
          </Link>
        )}
        {canVehicles && (
          <Link
            to="/reports/drivers"
            className={`${moduleCardClass} border-l-[var(--stat-2)]`}
            style={{ "--stat-edge": "var(--stat-2)" } as React.CSSProperties}
          >
            <div className={iconWrapClass}>
              <UserRound className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#002583]">
              Driver Reports
            </h2>
            <p className="mt-2 text-sm text-[#5B6678]">
              Driver assignments, leave, and license monitoring.
            </p>
          </Link>
        )}
        {canVehicles && (
          <Link
            to="/reports/vehicle-usage"
            className={`${moduleCardClass} border-l-[var(--stat-6)]`}
            style={{ "--stat-edge": "var(--stat-6)" } as React.CSSProperties}
          >
            <div className={iconWrapClass}>
              <Gauge className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#002583]">
              Vehicle Usage Reports
            </h2>
            <p className="mt-2 text-sm text-[#5B6678]">
              How often each vehicle is booked.
            </p>
          </Link>
        )}
      </div>

      {!canEvents && !canVehicles && (
        <p className={`${cardClass} text-sm text-[#5B6678]`}>
          No report modules are available for this role.
        </p>
      )}
    </div>
  );
};

export default ReportsHubPage;