import { useEffect, useMemo, useState, type FC, type ReactNode } from "react";
import { LazyListFooter, useLazyList } from "../../../components/LazyList/useLazyList";
import {
  Building2,
  Download,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import Spinner from "../../../components/Spinner/Spinner";
import RoleService from "../../../services/RoleService";
import OfficeService from "../../../services/OfficeService";
import type { RoleColumns } from "../../../interfaces/RoleColumns";
import type { OfficeColumns } from "../../../interfaces/OfficeColumns";
import type { UserColumns } from "../../../interfaces/UserColumns";
import { Permission } from "../../../permissions";
import { usePermissions } from "../../../hooks/usePermissions";

interface UserListProps {
  users: UserColumns[];
  loading: boolean;
  error?: string;
  onAddUser: () => void;
  onViewUser: (user: UserColumns) => void;
  onEditUser: (user: UserColumns) => void;
  onDeleteUser: (user: UserColumns) => void;
  onRefresh?: () => void;
}

// Palette taken from the top header / dashboard banner
const GRADIENT = "linear-gradient(90deg, var(--header-from) 0%, var(--header-to) 100%)";

const FIELD =
  "rounded-full border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25";

const ROW_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";

// ==========================================
// HELPERS
// ==========================================

// Format user full name
const formatFullName = (user: UserColumns): string => {
  const middleInitial = user.middle_name
    ? ` ${user.middle_name.charAt(0)}.`
    : "";

  const suffix = user.suffix_name ? ` ${user.suffix_name}` : "";

  return `${user.last_name}, ${user.first_name}${middleInitial}${suffix}`;
};

// Generate user initials
const getInitials = (user: UserColumns): string =>
  `${user.first_name?.charAt(0) ?? ""}${user.last_name?.charAt(0) ?? ""}`.toUpperCase();

// Safely format a date for filtering (YYYY-MM-DD, local time)
const getLocalDate = (dateValue: string | null | undefined): string => {
  if (!dateValue) return "";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const isActiveStatus = (status: string | null | undefined): boolean =>
  (status ?? "").toLowerCase() === "active";

const UserList: FC<UserListProps> = ({
  users,
  loading,
  error,
  onAddUser,
  onViewUser,
  onEditUser,
  onDeleteUser,
  onRefresh,
}) => {
  const { can } = usePermissions();
  const officeUsersOnly =
    can(Permission.USERS_VIEW) && !can(Permission.ROLES_VIEW);

  const [roles, setRoles] = useState<RoleColumns[]>([]);
  const [offices, setOffices] = useState<OfficeColumns[]>([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterOffice, setFilterOffice] = useState("");
  const [filterDate, setFilterDate] = useState("");

  // ==========================================
  // LOAD ROLES AND OFFICES
  // ==========================================

  useEffect(() => {
    const handleLoadRoles = async () => {
      try {
        const res = await RoleService.loadRoles();

        if (res.status === 200) {
          setRoles(res.data.roles ?? []);
        }
      } catch (err) {
        console.error("Error loading roles:", err);
      }
    };

    const handleLoadOffices = async () => {
      try {
        const res = await OfficeService.loadOffices();

        if (res.status === 200) {
          setOffices(res.data.offices ?? []);
        }
      } catch (err) {
        console.error("Error loading offices:", err);
      }
    };

    handleLoadRoles();
    handleLoadOffices();
  }, []);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredUsers = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        search === "" ||
        formatFullName(user).toLowerCase().includes(search) ||
        (user.email ?? "").toLowerCase().includes(search) ||
        (user.username ?? "").toLowerCase().includes(search) ||
        (user.position ?? "").toLowerCase().includes(search) ||
        (user.contact_number ?? "").toLowerCase().includes(search);

      const matchesRole =
        filterRole === "" || String(user.role_id) === filterRole;

      const matchesOffice =
        filterOffice === "" || String(user.office_id) === filterOffice;

      const matchesDate =
        filterDate === "" || getLocalDate(user.created_at) === filterDate;

      return matchesSearch && matchesRole && matchesOffice && matchesDate;
    });
  }, [users, searchTerm, filterRole, filterOffice, filterDate]);

  const hasActiveFilters = Boolean(
    searchTerm || filterRole || filterOffice || filterDate,
  );

  const handleClearFilters = () => {
    setSearchTerm("");
    setFilterRole("");
    setFilterOffice("");
    setFilterDate("");
  };

  const list = useLazyList(filteredUsers);

  // ==========================================
  // STATISTICS
  // ==========================================

  const totalUsers = users.length;

  const activeUsers = users.filter((user) =>
    isActiveStatus(user.account_status),
  ).length;

  const inactiveUsers = totalUsers - activeUsers;

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const handleExportPDF = async () => {
    if (filteredUsers.length === 0) return;

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const margin = 12;
    const navy: [number, number, number] = [18, 48, 112];
    const gold: [number, number, number] = [255, 184, 0];
    const ink: [number, number, number] = [30, 41, 59];
    const muted: [number, number, number] = [100, 116, 139];

    const loadImage = async (src: string) => {
      const response = await fetch(src);
      if (!response.ok) return null;
      const blob = await response.blob();
      return await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    };

    const [seal, mark] = await Promise.all([
      loadImage("/fcu-seal.png"),
      loadImage("/filsched-logo.png"),
    ]);

    if (seal) doc.addImage(seal, "PNG", margin, 8, 16, 16);
    if (mark) doc.addImage(mark, "PNG", margin + 20, 9, 16, 13);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    const wordX = margin + 40;
    doc.setTextColor(...navy);
    doc.text("FILS", wordX, 18);
    doc.setTextColor(...gold);
    doc.text("CHED", wordX + doc.getTextWidth("FILS"), 18);

    doc.setTextColor(...navy);
    doc.setFontSize(22);
    doc.text("User Management Report", margin, 36);

    const generated = new Date().toLocaleString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    const meta = `Generated on: ${generated}    |    Total Records: ${filteredUsers.length}`;
    doc.text(meta, margin, 43);

    const statusLabel = (user: UserColumns): string => {
      if (!user.role && !isActiveStatus(user.account_status)) return "Pending approval";
      if (isActiveStatus(user.account_status)) return "Active";
      if ((user.account_status ?? "").toLowerCase() === "inactive") return "Inactive";
      return user.account_status || "—";
    };

    const statusTone = (label: string): "green" | "blue" | "amber" => {
      if (label === "Active") return "green";
      if (label === "Inactive") return "blue";
      return "amber";
    };

    const createdOn = (value: string | null | undefined): string => {
      if (!value) return "—";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return "—";
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${month}/${day}/${date.getFullYear()}`;
    };

    autoTable(doc, {
      startY: 48,
      margin: { left: margin, right: margin, bottom: 16 },
      head: [["#", "Full Name", "Username", "Role", "Office", "Email", "Contact Number", "Status", "Date Created"]],
      body: filteredUsers.map((user, index) => [
        String(index + 1),
        formatFullName(user),
        user.username ?? "—",
        user.role?.name ?? "Awaiting role",
        user.office?.office_name ?? "—",
        user.email ?? "—",
        user.contact_number || "—",
        statusLabel(user),
        createdOn(user.created_at),
      ]),
      styles: {
        fontSize: 8,
        cellPadding: 2.4,
        textColor: ink,
        lineColor: [226, 232, 240],
        lineWidth: 0.15,
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: navy,
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
        halign: "left",
      },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 38 },
        2: { cellWidth: 28 },
        3: { cellWidth: 36 },
        6: { cellWidth: 28 },
        7: { cellWidth: 32, cellPadding: { left: 6, right: 2, top: 2.4, bottom: 2.4 } },
        8: { cellWidth: 24, halign: "center" },
      },
      didParseCell: (data) => {
        if (data.section !== "body" || data.column.index !== 7) return;
        const tone = statusTone(String(data.cell.raw));
        data.cell.styles.textColor =
          tone === "green" ? [22, 163, 74] : tone === "blue" ? [37, 99, 235] : [161, 98, 7];
        data.cell.styles.fontStyle = "bold";
      },
      didDrawCell: (data) => {
        if (data.section !== "body" || data.column.index !== 7) return;
        const tone = statusTone(String(data.cell.raw));
        const color =
          tone === "green" ? [34, 197, 94] : tone === "blue" ? [59, 130, 246] : [217, 164, 6];
        doc.setFillColor(color[0], color[1], color[2]);
        doc.circle(data.cell.x + 3.2, data.cell.y + data.cell.height / 2, 1.15, "F");
      },
    });

    const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 60;
    let footerY = finalY + 8;
    if (footerY > 195) {
      doc.addPage();
      footerY = 16;
    }

    doc.setFillColor(...navy);
    doc.circle(margin + 2.2, footerY - 1.1, 2.1, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("i", margin + 1.7, footerY - 0.3);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...navy);
    const count = filteredUsers.length;
    doc.text(`Showing 1–${count} of ${count} records`, margin + 7, footerY);

    doc.save("user-management-report.pdf");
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
          backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
        }}
      >
        <div>
          <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
            FilSched
          </p>
          <h1 className="text-[32px] font-bold leading-[1.15]">
            {officeUsersOnly ? "Office Users" : "User Management"}
          </h1>
          <p className="text-lg leading-tight text-white">
            {officeUsersOnly
              ? "Manage users in your office."
              : "Manage users, offices, roles and system access."}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={!onRefresh || loading}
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
          label="Total Users"
          value={totalUsers}
          icon={<Users size={18} />}
          edge="var(--stat-1)"
        />
        <StatCard
          label="Active Users"
          value={activeUsers}
          icon={<UserCheck size={18} />}
          edge="var(--stat-7)"
        />
        <StatCard
          label="Inactive Users"
          value={inactiveUsers}
          icon={<UserX size={18} />}
          edge="var(--stat-8)"
        />
        <StatCard
          label="Total Roles"
          value={roles.length}
          icon={<Shield size={18} />}
          edge="var(--stat-2)"
        />
        <StatCard
          label="Total Offices"
          value={offices.length}
          icon={<Building2 size={18} />}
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

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="font-semibold underline"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {/* FILTERS */}
      <section className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
        <div className="relative min-w-[240px] flex-1 basis-64">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A97B8]"
            aria-hidden="true"
          />

          <input
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search name, email, username..."
            aria-label="Search users"
            className={`w-full pl-11 ${FIELD}`}
          />
        </div>

        <select
          value={filterRole}
          onChange={(event) => setFilterRole(event.target.value)}
          aria-label="Filter by role"
          className={`${FIELD} min-w-0`}
        >
          <option value="">All Roles</option>

          {roles.map((role) => (
            <option key={role.role_id} value={role.role_id}>
              {role.name}
            </option>
          ))}
        </select>

        <select
          value={filterOffice}
          onChange={(event) => setFilterOffice(event.target.value)}
          aria-label="Filter by office"
          className={`${FIELD} min-w-0`}
        >
          <option value="">All Offices</option>

          {offices.map((office) => (
            <option key={office.office_id} value={office.office_id}>
              {office.office_name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filterDate}
          onChange={(event) => setFilterDate(event.target.value)}
          aria-label="Filter by date created"
          className={`${FIELD} min-w-0`}
        />

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="text-sm font-semibold text-[#5B6678] underline transition hover:text-[#2E5A99]"
          >
            Clear Filters
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportPDF()}
            disabled={filteredUsers.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={onAddUser}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500]"
          >
            <Plus size={16} aria-hidden="true" />
            Add User
          </button>
        </div>
      </section>

      {/* USER TABLE */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <Spinner />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Users size={36} className="mx-auto mb-3 text-[#8A97B8]" />

            <h3 className="font-semibold text-[#112138]">No users found</h3>

            <p className="mt-1 text-sm text-[#5B6678]">
              Try adjusting your search or filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead style={{ backgroundImage: GRADIENT }}>
                  <tr className="text-xs font-bold uppercase tracking-wide text-white">
                    <th className="px-5 py-4 text-center">No.</th>
                    <th className="px-5 py-4 text-center">Profile</th>
                    <th className="px-5 py-4">Full Name</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">Office</th>
                    <th className="px-5 py-4">Email</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E8EF]">
                  {list.visible.map((user, index) => {
                    const isActive = isActiveStatus(user.account_status);

                    return (
                      <tr
                        key={user.user_id}
                        className="transition hover:bg-[#F5F8FF]"
                      >
                        {/* NUMBER */}
                        <td className="px-5 py-4 text-center tabular-nums text-[#5B6678]">
                          {index + 1}
                        </td>

                        {/* PROFILE */}
                        <td className="px-5 py-4">
                          {user.profile_photo_url ? (
                            <img
                              src={user.profile_photo_url}
                              alt={`${formatFullName(user)} profile`}
                              className="mx-auto h-10 w-10 rounded-full border border-[#C9D6EE] object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div
                              className="mx-auto flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white"
                              style={{ backgroundImage: GRADIENT }}
                            >
                              {getInitials(user)}
                            </div>
                          )}
                        </td>

                        {/* FULL NAME */}
                        <td className="px-5 py-4">
                          <div className="font-semibold text-[#112138]">
                            {formatFullName(user)}
                          </div>
                        </td>

                        {/* ROLE */}
                        <td className="px-5 py-4 text-[#5B6678]">
                          {user.role?.name ?? "Awaiting role"}
                        </td>

                        {/* OFFICE */}
                        <td className="px-5 py-4 text-[#5B6678]">
                          {user.office?.office_name ?? "-"}
                        </td>

                        {/* EMAIL */}
                        <td className="px-5 py-4 text-[#5B6678]">
                          {user.email ?? "-"}
                        </td>

                        {/* STATUS */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                              isActive
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : "bg-[#FEE2E2] text-[#B91C1C]"
                            }`}
                          >
                            {!user.role && user.account_status !== "Active"
                              ? "Pending approval"
                              : user.account_status ?? "-"}
                          </span>
                        </td>

                        {/* ACTIONS */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {/* VIEW */}
                            <button
                              type="button"
                              onClick={() => onViewUser(user)}
                              aria-label={`View ${formatFullName(user)}`}
                              title="View"
                              className={`${ROW_BUTTON} border-[#B7E8C6] bg-[#DCFCE7] text-[#15803D] hover:bg-[#C8F5D8]`}
                            >
                              <Eye size={13} />
                              <span className="hidden 2xl:inline">View</span>
                            </button>

                            {/* EDIT */}
                            <button
                              type="button"
                              onClick={() => onEditUser(user)}
                              aria-label={`Edit ${formatFullName(user)}`}
                              title="Edit"
                              className={`${ROW_BUTTON} border-[#C9D6EE] bg-[#E3EBFF] text-[#1F4FC0] hover:bg-[#D2DFFF]`}
                            >
                              <Pencil size={13} />
                              <span className="hidden 2xl:inline">Edit</span>
                            </button>

                            {/* DELETE */}
                            <button
                              type="button"
                              onClick={() => onDeleteUser(user)}
                              aria-label={`Delete ${formatFullName(user)}`}
                              title="Delete"
                              className={`${ROW_BUTTON} border-[#F5C2C2] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FDCFCF]`}
                            >
                              <Trash2 size={13} />
                              <span className="hidden 2xl:inline">Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

                        <LazyListFooter
              shown={list.shown}
              total={list.total}
              hasMore={list.hasMore}
              noun="users"
              sentinelRef={list.sentinelRef}
            />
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

const StatCard: FC<StatCardProps> = ({ label, value, icon, edge }) => {
  return (
    <article
      className="stat-card flex min-h-28 items-center justify-between gap-4 rounded-[20px] border-l-[7px] bg-white py-4 pl-5 pr-5 font-['Nunito',ui-sans-serif,system-ui,sans-serif] shadow-[0_6px_10px_rgba(0,0,0,0.22)]"
      style={{ borderLeftColor: edge, "--stat-edge": edge } as React.CSSProperties}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase leading-snug tracking-wide text-[#4A5568]">
          {label}
        </p>
        <p className="mt-1 text-4xl font-extrabold leading-none tabular-nums text-[#1B3A80]">
          {value}
        </p>
      </div>

      <span className="stat-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E6E6E6] text-[#1B3A80]">
        {icon}
      </span>
    </article>
  );
};

export default UserList;