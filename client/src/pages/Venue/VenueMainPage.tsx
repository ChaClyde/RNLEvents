import { useCallback, useEffect, useMemo, useState, type FC, type ReactNode } from "react";
import {
  Building2,
  CircleCheck,
  CircleX,
  Clock,
  Package,
  RefreshCw,
  Users,
} from "lucide-react";

import VenueService from "../../services/VenueService";
import type { VenueColumns } from "../../interfaces/VenueColumns";

import { useToastMessage } from "../../hooks/useToastMessage";
import ToastMessage from "../../components/ToastMessage/ToastMessage";
import Spinner from "../../components/Spinner/Spinner";

import VenueList, { StatCard } from "./components/VenueList";
import AddVenueFormModal from "./components/AddVenueFormModal";
import DeleteVenueFormModal from "./components/DeleteFormModal";
import EditVenueFormModal from "./components/EditFormModal";
import ViewVenueModal from "./components/ViewVenueModal";
import VenueResourcesModal from "./components/VenueResourcesModal";
import OvertimeRatesPanel from "./components/OvertimeRatesPanel";

type VenueTab = "venues" | "resources" | "overtime";

const TABS: ReadonlyArray<readonly [VenueTab, string]> = [
  ["venues", "Venues"],
  ["resources", "Venue Resources"],
  ["overtime", "Overtime Rates"],
];

interface DatedRateRow {
  overtime_rate: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}

const isCurrentRate = (rate: DatedRateRow, today: string) => {
  if (!rate.is_active || rate.effective_from > today) return false;
  return !rate.effective_to || rate.effective_to >= today;
};

const VenueMainPage = () => {
  const [venues, setVenues] = useState<VenueColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isResourcesOpen, setIsResourcesOpen] = useState(false);

  const [selectedVenue, setSelectedVenue] = useState<VenueColumns | null>(null);
  const [tab, setTab] = useState<VenueTab>("venues");
  const [configuredOvertime, setConfiguredOvertime] = useState(0);
  const [activeRateCount, setActiveRateCount] = useState(0);
  const [overtimeChargeCount, setOvertimeChargeCount] = useState(0);

  const { message, isVisible, showToastMessage, closeToastMessage } =
    useToastMessage("", false);

  const [toastIsFailed, setToastIsFailed] = useState(false);

  const notify = useCallback(
    (message: string, isFailed = false) => {
      setToastIsFailed(isFailed);
      showToastMessage(message);
    },
    [showToastMessage],
  );

  const loadVenues = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await VenueService.loadVenues();
      const data = response.data?.data ?? response.data ?? [];

      setVenues(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error("Failed to load venues:", err);

      setError(
        err.response?.data?.message ??
          "Unable to load venues. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVenues();
  }, [loadVenues]);

  useEffect(() => {
    let cancelled = false;
    const today = new Date().toISOString().slice(0, 10);

    Promise.all(
      venues.map(async (venue) => {
        try {
          const response = await VenueService.loadRates(venue.venue_id);
          const current = ((response.data.data ?? []) as DatedRateRow[]).filter(
            (rate) => isCurrentRate(rate, today),
          );
          return {
            configured: current.length > 0,
            active: current.length,
            charged: current.filter((rate) => Number(rate.overtime_rate ?? 0) > 0)
              .length,
          };
        } catch {
          return { configured: false, active: 0, charged: 0 };
        }
      }),
    ).then((rows) => {
      if (cancelled) return;
      setConfiguredOvertime(rows.filter((row) => row.configured).length);
      setActiveRateCount(rows.reduce((sum, row) => sum + row.active, 0));
      setOvertimeChargeCount(rows.reduce((sum, row) => sum + row.charged, 0));
    });

    return () => {
      cancelled = true;
    };
  }, [venues]);

  const resources = useMemo(
    () => venues.flatMap((venue) => venue.resources ?? []),
    [venues],
  );

  const venuesWithResources = venues.filter(
    (venue) => (venue.resources?.length ?? 0) > 0,
  ).length;

  const availableVenues = venues.filter(
    (venue) => (venue.status ?? "").toLowerCase() === "available",
  ).length;

  const handleView = (venue: VenueColumns) => {
    setSelectedVenue(venue);
    setIsViewOpen(true);
  };

  const handleEdit = (venue: VenueColumns) => {
    setSelectedVenue(venue);
    setIsEditOpen(true);
  };

  const handleDelete = (venue: VenueColumns) => {
    setSelectedVenue(venue);
    setIsDeleteOpen(true);
  };

  const closeView = () => {
    setIsViewOpen(false);
    setSelectedVenue(null);
  };

  const closeEdit = () => {
    setIsEditOpen(false);
    setSelectedVenue(null);
  };

  const closeDelete = () => {
    setIsDeleteOpen(false);
    setSelectedVenue(null);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      <ToastMessage
        message={message}
        isVisible={isVisible}
        isFailed={toastIsFailed}
        onClose={closeToastMessage}
      />

      <SectionBanner
        title={
          tab === "resources"
            ? "Venue Resources"
            : tab === "overtime"
              ? "Overtime Rates"
              : "Venue Management"
        }
        subtitle={
          tab === "resources"
            ? "Review the equipment and resources available in each venue."
            : tab === "overtime"
              ? "Set and review the hourly overtime rate for each venue."
              : "Browse and manage registered university venues."
        }
        onRefresh={loadVenues}
        loading={loading}
        action={
          tab === "resources" ? (
            <button
              type="button"
              onClick={() => setIsResourcesOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#FFB800] px-6 py-3 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500]"
            >
              <Package size={16} aria-hidden="true" />
              Manage Resources
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {tab === "resources" ? (
          <>
            <StatCard label="Total Resources" value={resources.length} icon={<Package size={18} />} edge="var(--stat-3)" />
            <StatCard label="Venues With Resources" value={venuesWithResources} icon={<Building2 size={18} />} edge="var(--stat-1)" />
            <StatCard label="Venues Without Resources" value={venues.length - venuesWithResources} icon={<CircleX size={18} />} edge="var(--stat-8)" />
            <StatCard label="Available Items" value={resources.filter((item) => item.availability_type === "available").length} icon={<CircleCheck size={18} />} edge="var(--stat-7)" />
            <StatCard label="Total Quantity" value={resources.reduce((sum, item) => sum + (item.total_quantity ?? 0), 0)} icon={<Users size={18} />} edge="var(--stat-2)" />
          </>
        ) : tab === "overtime" ? (
          <>
            <StatCard label="Total Venues" value={venues.length} icon={<Building2 size={18} />} edge="var(--stat-1)" />
            <StatCard label="Rates Configured" value={configuredOvertime} icon={<CircleCheck size={18} />} edge="var(--stat-7)" />
            <StatCard label="Not Yet Configured" value={venues.length - configuredOvertime} icon={<CircleX size={18} />} edge="var(--stat-8)" />
            <StatCard label="Active Rate Records" value={activeRateCount} icon={<Clock size={18} />} edge="var(--stat-2)" />
            <StatCard label="With Overtime Charge" value={overtimeChargeCount} icon={<Package size={18} />} edge="var(--stat-3)" />
          </>
        ) : (
          <>
            <StatCard label="Total Venues" value={venues.length} icon={<Building2 size={18} />} edge="var(--stat-1)" />
            <StatCard label="Available Venues" value={availableVenues} icon={<CircleCheck size={18} />} edge="var(--stat-7)" />
            <StatCard label="Unavailable Venues" value={venues.length - availableVenues} icon={<CircleX size={18} />} edge="var(--stat-8)" />
            <StatCard label="Total Capacity" value={venues.reduce((sum, venue) => sum + (venue.capacity ?? 0), 0)} icon={<Users size={18} />} edge="var(--stat-2)" />
            <StatCard label="Total Resources" value={resources.length} icon={<Package size={18} />} edge="var(--stat-3)" />
          </>
        )}
      </div>

      <nav
        aria-label="Venue sections"
        className="flex flex-wrap gap-2 rounded-2xl bg-white p-2 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]"
      >
        {TABS.map(([key, label]) => {
          const isActive = tab === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-current={isActive ? "page" : undefined}
              className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "bg-[#2E5A99] text-white shadow-sm"
                  : "text-[#5B6678] hover:bg-[#E3EBFF] hover:text-[#1B3A80]"
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      {tab === "venues" && (
        <VenueList
          venues={venues}
          loading={loading}
          error={error}
          onAddVenue={() => setIsAddOpen(true)}
          onView={handleView}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onRefresh={loadVenues}
        />
      )}

      {/* RESOURCES TAB */}
      {tab === "resources" && (
        <>
          {error && <ErrorAlert message={error} onRetry={loadVenues} />}

          {loading ? (
            <LoadingCard />
          ) : venues.length === 0 ? (
            <div className="rounded-2xl bg-white px-6 py-14 text-center shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
              <Package size={36} className="mx-auto mb-3 text-[#8A97B8]" />
              <h3 className="font-semibold text-[#112138]">No venues found</h3>
              <p className="mt-1 text-sm text-[#5B6678]">
                Add a venue first to record its resources.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {venues.map((venue) => (
                <article
                  key={venue.venue_id}
                  className="rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-[#112138]">
                      {venue.venue}
                    </h3>

                    <span className="rounded-full bg-[#E3EBFF] px-2.5 py-1 text-xs font-semibold text-[#1F4FC0]">
                      {venue.resources?.length ?? 0} items
                    </span>
                  </div>

                  {(venue.resources ?? []).length === 0 ? (
                    <p className="text-sm text-[#8A97B8]">
                      No resources recorded.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {venue.resources?.map((resource) => (
                        <li
                          key={resource.resource_id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F8FF] px-3 py-2"
                        >
                          <span className="font-medium text-[#112138]">
                            {resource.resource_name}
                            {resource.total_quantity != null
                              ? ` · ${resource.total_quantity}`
                              : ""}
                          </span>

                          <span className="text-xs capitalize text-[#5B6678]">
                            {resource.availability_type.replaceAll("_", " ")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* OVERTIME TAB */}
      {tab === "overtime" && (
        <>
          {error && <ErrorAlert message={error} onRetry={loadVenues} />}

          {loading ? (
            <LoadingCard />
          ) : (
            <OvertimeRatesPanel venues={venues} onSaved={loadVenues} />
          )}
        </>
      )}

      {/* Add Venue */}
      <AddVenueFormModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={loadVenues}
        onNotify={notify}
      />

      {/* View Venue */}
      <ViewVenueModal
        isOpen={isViewOpen}
        venue={selectedVenue}
        onClose={closeView}
      />

      {/* Edit Venue */}
      <EditVenueFormModal
        isOpen={isEditOpen}
        venue={selectedVenue}
        onClose={closeEdit}
        onSuccess={loadVenues}
        onNotify={notify}
      />

      {/* Delete Venue */}
      <DeleteVenueFormModal
        isOpen={isDeleteOpen}
        venue={selectedVenue}
        onClose={closeDelete}
        onSuccess={loadVenues}
        onNotify={notify}
      />

      {/* Venue Resources */}
      <VenueResourcesModal
        isOpen={isResourcesOpen}
        venues={venues}
        onClose={() => setIsResourcesOpen(false)}
        onSuccess={loadVenues}
      />
    </div>
  );
};

// ==========================================
// SHARED PIECES FOR THE NON-VENUE TABS
// ==========================================

interface SectionBannerProps {
  title: string;
  subtitle: string;
  loading: boolean;
  onRefresh: () => void;
  action?: ReactNode;
}

// Same banner style as the User List / Venue List
const SectionBanner: FC<SectionBannerProps> = ({
  title,
  subtitle,
  loading,
  onRefresh,
  action,
}) => (
  <header
    className="flex flex-col gap-4 rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] lg:flex-row lg:items-center lg:justify-between"
    style={{
      backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
    }}
  >
    <div>
      <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
        FilSched
      </p>
      <h1 className="text-[32px] font-bold leading-[1.15]">{title}</h1>
      <p className="text-lg leading-tight text-white">{subtitle}</p>
    </div>

    <div className="flex flex-wrap items-center gap-3">
      {action}

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="inline-flex items-center gap-3 rounded-full bg-white py-3 pl-3 pr-6 text-sm font-bold text-[#1B3A80] shadow-sm transition hover:bg-[#F1F4FA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800] disabled:opacity-70"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2F63D4] text-white">
          <RefreshCw
            size={14}
            aria-hidden="true"
            className={loading ? "animate-spin" : ""}
          />
        </span>
        Refresh
      </button>
    </div>
  </header>
);

const ErrorAlert: FC<{ message: string; onRetry: () => void }> = ({
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="flex flex-col justify-between gap-2 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center"
  >
    <span>{message}</span>

    <button type="button" onClick={onRetry} className="font-semibold underline">
      Try again
    </button>
  </div>
);

const LoadingCard: FC = () => (
  <div className="flex min-h-[300px] items-center justify-center rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
    <Spinner />
  </div>
);

export default VenueMainPage;