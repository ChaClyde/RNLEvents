import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { isAxiosError } from "axios";
import {
  Download,
  Lock,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import RoleStatusBadge from "./RoleStatusBadge";
import type { RoleColumns, RoleStatus } from "../../../interfaces/RoleColumns";

import Spinner from "../../../components/Spinner/Spinner";
import RoleService from "../../../services/RoleService";

interface RoleListProps {
  refreshKey?: boolean;
  onAdd?: () => void;
  onEdit: (role: RoleColumns) => void;
  onDelete: (role: RoleColumns) => void;
}

type RoleResponse = {
  roles: RoleColumns[];
};

const ITEMS_PER_PAGE = 10;

// Palette taken from the top header / dashboard banner
const GRADIENT = "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const PAGE_BUTTON =
  "rounded-lg border border-[#C9D6EE] bg-white px-3 py-2 text-sm font-medium text-[#1B3A80] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-40";

const ROW_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";

const RoleList: React.FC<RoleListProps> = ({
  refreshKey,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const [roles, setRoles] = useState<RoleColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RoleStatus>("all");

  const [typeFilter, setTypeFilter] = useState<"all" | "system" | "custom">(
    "all",
  );

  const [currentPage, setCurrentPage] = useState(1);

  // Tracks which role is currently being activated/deactivated.
  const [updatingRoleId, setUpdatingRoleId] = useState<number | null>(null);

  const [statusActionError, setStatusActionError] = useState("");

  // ==========================================
  // LOAD ROLES
  // ==========================================

  const handleLoadRoles = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await RoleService.loadRoles();
      const data = response.data as RoleResponse;

      setRoles(Array.isArray(data.roles) ? data.roles : []);
    } catch (err) {
      console.error("Failed to load roles:", err);

      if (isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
            "Unable to load roles. Please try again.",
        );
      } else {
        setError("An unexpected error occurred while loading roles.");
      }

      setRoles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    handleLoadRoles();
  }, [handleLoadRoles, refreshKey]);

  // ==========================================
  // ACTIVATE / DEACTIVATE ROLE
  // ==========================================

  const handleToggleStatus = async (role: RoleColumns) => {
    if (updatingRoleId !== null) return;

    const isCurrentlyActive = role.status === "active";

    // System roles cannot be deactivated.
    if (role.is_system_role && isCurrentlyActive) {
      setStatusActionError("System roles cannot be deactivated.");
      return;
    }

    const action = isCurrentlyActive ? "deactivate" : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} the "${role.name}" role?`,
    );

    if (!confirmed) return;

    try {
      setUpdatingRoleId(role.role_id);
      setStatusActionError("");

      if (isCurrentlyActive) {
        await RoleService.deactivateRole(role.role_id);
      } else {
        await RoleService.activateRole(role.role_id);
      }

      // Update the table immediately after successful API response.
      setRoles((previousRoles) =>
        previousRoles.map((item) =>
          item.role_id === role.role_id
            ? {
                ...item,
                status: isCurrentlyActive ? "inactive" : "active",
              }
            : item,
        ),
      );
    } catch (err) {
      console.error("Failed to update role status:", err);

      if (isAxiosError(err)) {
        setStatusActionError(
          err.response?.data?.message ||
            `Unable to ${action} this role. Please try again.`,
        );
      } else {
        setStatusActionError(
          "An unexpected error occurred while updating the role.",
        );
      }

      // Reload from the server if the update failed.
      handleLoadRoles();
    } finally {
      setUpdatingRoleId(null);
    }
  };

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredRoles = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return roles.filter((role) => {
      const matchesSearch =
        !normalizedSearch ||
        [String(role.role_id), role.name, role.slug, role.description ?? ""].some((value) =>
          value.toLowerCase().includes(normalizedSearch),
        );

      const matchesStatus =
        statusFilter === "all" || role.status === statusFilter;

      const matchesType =
        typeFilter === "all" ||
        (typeFilter === "system" && role.is_system_role) ||
        (typeFilter === "custom" && !role.is_system_role);

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [roles, searchTerm, statusFilter, typeFilter]);

  // ==========================================
  // PAGINATION
  // ==========================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRoles.length / ITEMS_PER_PAGE),
  );

  const paginatedRoles = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

    return filteredRoles.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredRoles, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, typeFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ==========================================
  // STATISTICS
  // ==========================================

  const totalRoles = roles.length;

  const activeRoles = roles.filter((role) => role.status === "active").length;

  const inactiveRoles = roles.filter(
    (role) => role.status === "inactive",
  ).length;

  const systemRoles = roles.filter((role) => role.is_system_role).length;

  const customRoles = roles.filter((role) => !role.is_system_role).length;

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = () => {
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text("Role Management Report", 14, 18);

    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 26);
    doc.text(`Total Roles: ${totalRoles}`, 14, 33);
    doc.text(`Active Roles: ${activeRoles}`, 14, 40);
    doc.text(`Inactive Roles: ${inactiveRoles}`, 14, 47);
    doc.text(`System Roles: ${systemRoles}`, 14, 54);
    doc.text(`Custom Roles: ${customRoles}`, 14, 61);

    autoTable(doc, {
      startY: 69,
      head: [["No.", "Role ID", "Role Name", "Slug", "Description", "Type", "Status", "Users"]],
      body: filteredRoles.map((role, index) => [
        String(index + 1),
        String(role.role_id),
        role.name,
        role.slug,
        role.description || "No description",
        role.is_system_role ? "System" : "Custom",
        role.status.toUpperCase(),
        String(role.users_count ?? 0),
      ]),
      styles: {
        fontSize: 8,
        cellPadding: 3,
      },
      headStyles: {
        fontStyle: "bold",
        fillColor: [46, 90, 153], // header blue #2E5A99
        textColor: [255, 255, 255],
      },
    });

    doc.save("role-management-report.pdf");
  };

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <div className="space-y-6">
      {/* BANNER (same as the dashboard banner) */}
      <header
        className="flex flex-col gap-4 rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] lg:flex-row lg:items-center lg:justify-between"
        style={{
          backgroundImage: "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            Role Management
          </h1>
          <p className="text-lg leading-tight text-white">
            Manage system roles and their assigned users.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadRoles}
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
      </header>

      {/* STATISTICS (same cards as the dashboard) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total Roles"
          value={totalRoles}
          icon={<Shield size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Active Roles"
          value={activeRoles}
          icon={<ShieldCheck size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Inactive Roles"
          value={inactiveRoles}
          icon={<Power size={18} />}
          edge="var(--stat-8)"
        />
        <StatCard
          label="System Roles"
          value={systemRoles}
          icon={<Lock size={18} />}
          edge="var(--stat-2)"
        />
        <StatCard
          label="Custom Roles"
          value={customRoles}
          icon={<Users size={18} />}
          edge="var(--stat-3)"
        />
      </div>

      {/* LOAD ERROR */}
      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-2 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C] sm:flex-row sm:items-center"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={handleLoadRoles}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* STATUS ACTION ERROR */}
      {statusActionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C]"
        >
          <span>{statusActionError}</span>

          <button
            type="button"
            onClick={() => setStatusActionError("")}
            className="font-semibold"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {/* FILTERS */}
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF] lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A97B8]"
            aria-hidden="true"
          />

          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search role ID, name, slug, or description..."
            aria-label="Search roles"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as "all" | RoleStatus)
          }
          aria-label="Filter by status"
          className={FIELD}
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        <select
          value={typeFilter}
          onChange={(event) =>
            setTypeFilter(event.target.value as "all" | "system" | "custom")
          }
          aria-label="Filter by type"
          className={FIELD}
        >
          <option value="all">All Types</option>
          <option value="system">System Roles</option>
          <option value="custom">Custom Roles</option>
        </select>

        <div className="flex items-center gap-2 lg:ml-auto">
          <button
            type="button"
            onClick={handleExportPDF}
            disabled={filteredRoles.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>

          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500]"
            >
              <Plus size={16} aria-hidden="true" />
              Add Role
            </button>
          )}
        </div>
      </section>

      {/* ROLE TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredRoles.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Shield size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">No roles found</h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              Try adjusting your search or filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4">No.</th>
                    <th className="px-5 py-4">Role ID</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">Slug</th>
                    <th className="px-5 py-4">Description</th>
                    <th className="px-5 py-4">Type</th>
                    <th className="px-5 py-4">Users</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {paginatedRoles.map((role, index) => {
                    const isUpdating = updatingRoleId === role.role_id;
                    const rowNumber = (currentPage - 1) * ITEMS_PER_PAGE + index + 1;

                    const isActive = role.status === "active";

                    const cannotDeactivate = role.is_system_role && isActive;

                    return (
                      <tr
                        key={role.role_id}
                        className="transition hover:bg-[#F5F8FF]"
                      >
                        <td className="px-5 py-4 text-[#5B6678]">{rowNumber}</td>
                        <td className="px-5 py-4 font-semibold text-[#112138]">
                          {role.role_id}
                        </td>

                        {/* ROLE NAME */}
                        <td className="px-5 py-4">
                          <div className="font-semibold text-[#112138]">
                            {role.name}
                          </div>
                        </td>

                        {/* SLUG */}
                        <td className="px-5 py-4">
                          <code className="rounded bg-[#F1F4FA] px-2 py-1 text-xs text-[#5B6678]">
                            {role.slug}
                          </code>
                        </td>

                        {/* DESCRIPTION */}
                        <td className="max-w-[260px] px-5 py-4 text-[#5B6678]">
                          <span className="line-clamp-2">
                            {role.description || "No description"}
                          </span>
                        </td>

                        {/* TYPE */}
                        <td className="px-5 py-4">
                          {role.is_system_role ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EBFF] px-2.5 py-1 text-xs font-semibold text-[#1B3A80]">
                              <Lock size={12} />
                              System
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-[#EDF0F5] px-2.5 py-1 text-xs font-semibold text-[#5B6678]">
                              Custom
                            </span>
                          )}
                        </td>

                        {/* USERS */}
                        <td className="px-5 py-4 font-semibold tabular-nums text-[#1B3A80]">
                          {role.users_count ?? 0}
                        </td>

                        {/* STATUS */}
                        <td className="px-5 py-4">
                          <RoleStatusBadge status={role.status} />
                        </td>

                        {/* ACTIONS */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {/* EDIT */}
                            <button
                              type="button"
                              onClick={() => onEdit(role)}
                              aria-label={`Edit ${role.name}`}
                              className={`${ROW_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={13} />
                              Edit
                            </button>

                            {/* ACTIVATE / DEACTIVATE */}
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(role)}
                              disabled={
                                isUpdating ||
                                updatingRoleId !== null ||
                                cannotDeactivate
                              }
                              title={
                                cannotDeactivate
                                  ? "System roles cannot be deactivated"
                                  : undefined
                              }
                              aria-label={
                                isActive
                                  ? `Deactivate ${role.name}`
                                  : `Activate ${role.name}`
                              }
                              className={`${ROW_BUTTON} ${
                                isActive
                                  ? "border-[#F0DC8C] bg-[#FFF1C2] text-[#7A5600] hover:bg-[#FFE89A]"
                                  : "border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]"
                              }`}
                            >
                              {isUpdating ? (
                                <span className="block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                              ) : (
                                <Power size={13} />
                              )}
                              {isActive ? "Deactivate" : "Activate"}
                            </button>

                            {/* DELETE */}
                            {!role.is_system_role && (
                              <button
                                type="button"
                                onClick={() => onDelete(role)}
                                title="Move to trash"
                                aria-label={`Delete ${role.name}`}
                                className={`${ROW_BUTTON} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                              >
                                <Trash2 size={13} />
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col justify-between gap-3 border-t border-[#E5E8EF] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-sm text-[#5B6678]">
                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1} to{" "}
                {Math.min(currentPage * ITEMS_PER_PAGE, filteredRoles.length)}{" "}
                of {filteredRoles.length} roles
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((page) => page - 1)}
                  className={PAGE_BUTTON}
                >
                  Previous
                </button>

                <span className="text-sm text-[#5B6678]">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((page) => page + 1)}
                  className={PAGE_BUTTON}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

// ==========================================
// STAT CARD COMPONENT
// ==========================================

interface StatCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  edge: string; // left edge color
}

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, edge }) => {
  return (
    <article
      className="flex min-h-28 items-center justify-between gap-4 rounded-[20px] border-l-[7px] bg-white py-4 pl-5 pr-5 font-['Nunito',ui-sans-serif,system-ui,sans-serif] shadow-[0_6px_10px_rgba(0,0,0,0.22)]"
      style={{ borderLeftColor: edge }}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase leading-snug tracking-wide text-[#4A5568]">
          {label}
        </p>
        <p className="mt-1 text-4xl font-extrabold leading-none tabular-nums text-[#1B3A80]">
          {value}
        </p>
      </div>

      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6E6E6] text-[#1B3A80]">
        {icon}
      </span>
    </article>
  );
};

export default RoleList;
