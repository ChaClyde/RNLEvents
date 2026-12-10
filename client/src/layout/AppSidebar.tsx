import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useSidebar } from "../contexts/SidebarContext";
import { ROLE_LABELS, useAuth } from "../contexts/AuthContext";
import { getVisibleSidebarItems, RoleSlug } from "../permissions";
import {
  FiHome,
  FiUsers,
  FiShield,
  FiBriefcase,
  FiCalendar,
  FiMapPin,
  FiCheckSquare,
  FiCheckCircle,
  FiTrash2,
  FiChevronDown,
  FiTruck,
  FiList,
  FiUser,
  FiClipboard,
  FiBookOpen,
  FiBarChart2,
  FiActivity,
  FiFileText,
  FiMessageSquare,
  FiBell,
  FiSettings,
} from "react-icons/fi";
import { eventApprovalService } from "../services/EventApprovalService";
import VehicleBookingService from "../services/VehicleBookingService";

/*
|--------------------------------------------------------------------------
| FilSched Sidebar Theme (matches AppHeader)
|--------------------------------------------------------------------------
| bg gradient    #112138 -> #1A3560  Same navy the header starts with
| divider        white/10            Borders and dividers
| inactive       #B8C4D9             Muted text and icons
| hover          white/10 + white    Hover background and text
| active         white/10 + white    Active pill, with a yellow bar on the left
| yellow         #FBDB1B             Active bar, badges, footer dot (logo "Sched")
| focus          #FFB800             Focus rings (same as header)
| tooltip        #FFFFFF / #112138   Background / text
*/

// The sidebar clips overflow, so the tooltip is `fixed` and positioned from
// the hovered item. That way it is never cut off at the sidebar's edge.
const Tooltip = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const show = (e: React.SyntheticEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setPos({ top: rect.top + rect.height / 2, left: rect.right + 12 });
  };

  return (
    <div
      className="w-full"
      onMouseEnter={show}
      onMouseLeave={() => setPos(null)}
      onFocus={show}
      onBlur={() => setPos(null)}
    >
      {children}

      {pos && (
        <div
          role="tooltip"
          style={{ top: pos.top, left: pos.left }}
          className="pointer-events-none fixed z-60 -translate-y-1/2 whitespace-nowrap rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#112138] shadow-lg"
        >
          {label}
          <div className="absolute right-full top-1/2 -translate-y-1/2 border-[5px] border-transparent border-r-white" />
        </div>
      )}
    </div>
  );
};

const CollapsedMenu = ({
  label,
  icon,
  badge,
  children,
  open,
  onToggle,
  inactiveLink,
  activeLink,
  focusRing,
}: {
  label: string;
  icon: React.ReactNode;
  badge?: number;
  children: { id: string; path: string; text: string }[];
  open: boolean;
  onToggle: () => void;
  inactiveLink: string;
  activeLink: string;
  focusRing: string;
}) => (
  <div className="space-y-0.5">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={`${label} menu`}
      title={label}
      className={`relative flex w-full flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-base transition-colors duration-150 ${focusRing} ${
        open ? "bg-white/10 text-white" : inactiveLink
      }`}
    >
      <span className="leading-none">{icon}</span>
      <FiChevronDown
        size={12}
        aria-hidden
        className={`shrink-0 transition-transform duration-300 ${open ? "rotate-180 text-white" : ""}`}
      />
      {badge !== undefined && badge > 0 && (
        <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-[#FBDB1B]" />
      )}
    </button>

    {open &&
      children.map((child) => (
        <Tooltip key={child.id} label={child.text}>
          <NavLink
            to={child.path}
            end
            aria-label={child.text}
            className={({ isActive }) => `
              relative flex w-full items-center justify-center rounded-lg py-2.5 text-base
              transition-colors duration-150 ${focusRing}
              ${isActive ? activeLink : inactiveLink}
            `}
          >
            {navIcons[child.id]}
          </NavLink>
        </Tooltip>
      ))}
  </div>
);

const navIcons: Record<string, React.ReactNode> = {
  dashboard: <FiHome />,
  calendar: <FiCalendar />,
  user_management: <FiUsers />,
  roles: <FiShield />,
  offices: <FiBriefcase />,
  users: <FiUsers />,
  event_management: <FiCalendar />,
  venues: <FiMapPin />,
  events: <FiCalendar />,
  vehicle_management: <FiTruck />,
  vehicles: <FiList />,
  drivers: <FiUser />,
  trips: <FiClipboard />,
  my_bookings: <FiBookOpen />,
  "my-events": <FiCalendar />,
  "my-vehicles": <FiTruck />,
  booking_management: <FiBookOpen />,
  "event-bookings": <FiList />,
  "vehicle-bookings": <FiList />,
  approval_management: <FiCheckCircle />,
  "event-approvals": <FiCheckSquare />,
  "vehicle-approvals": <FiCheckSquare />,
  reports: <FiBarChart2 />,
  system_history: <FiActivity />,
  audit_logs: <FiFileText />,
  messenger: <FiMessageSquare />,
  announcements: <FiBell />,
  settings: <FiSettings />,
  trash: <FiTrash2 />,
};

const AppSidebar = () => {
  const { isOpen, isMobile, toggleSidebar, closeMobileSidebar } = useSidebar();
  const { pathname } = useLocation();
  const { user } = useAuth();

  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({});
  const [flyoutId, setFlyoutId] = useState<string | null>(null);

  const toggleMenu = (menu: string) =>
    setOpenMenus((prev) => ({ ...prev, [menu]: !prev[menu] }));

  // Number of approval requests waiting on the logged-in approver
  const [pendingApprovals, setPendingApprovals] = useState(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    Promise.allSettled([
      eventApprovalService.awaitingMyApproval(),
      VehicleBookingService.awaitingMyApproval(),
    ]).then(([events, vehicles]) => {
      if (cancelled) return;
      const eventCount =
        events.status === "fulfilled" ? events.value.length : 0;
      const vehicleCount =
        vehicles.status === "fulfilled" ? vehicles.value.length : 0;
      setPendingApprovals(eventCount + vehicleCount);
    });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const sidebarItems = useMemo(
    () => getVisibleSidebarItems(user, pendingApprovals),
    [user, pendingApprovals],
  );

  useEffect(() => {
    if (isOpen) setFlyoutId(null);
  }, [isOpen]);

  useEffect(() => {
    if (isMobile) closeMobileSidebar();
  }, [pathname, isMobile, closeMobileSidebar]);

  const displayName = user?.full_name || [user?.first_name, user?.last_name].filter(Boolean).join(" ") || "Signed in";
  const nameParts = displayName.split(/\s+/).filter(Boolean);
  const initials = (nameParts.length > 1
    ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`
    : displayName.slice(0, 1)
  ).toUpperCase();
  const roleSlug = user?.role?.slug as RoleSlug | undefined;
  const roleLabel = roleSlug ? ROLE_LABELS[roleSlug] : user?.role?.name;

  // Shared focus style, same yellow ring as the header buttons
  const focusRing =
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB800]/60";

  // Muted blue-grey on navy; soft white pill on hover; active item gets the
  // pill in bold white text plus a yellow indicator bar on the left edge
  const inactiveLink = "text-[#B8C4D9] hover:bg-white/10 hover:text-white";
  const activeLink = `
    bg-white/10 text-white font-semibold
    before:absolute before:left-0 before:top-1/2 before:h-6 before:w-1
    before:-translate-y-1/2 before:rounded-r-full before:bg-[#FBDB1B]
  `;
  const activeChild = activeLink;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#112138]/40 sm:hidden"
          onClick={toggleSidebar}
        />
      )}

      {/* Expanded: w-64. Collapsed: icon rail (w-17) on sm+, hidden on phones */}
      <aside
        id="top-bar-sidebar"
        className={`
          fixed top-16 bottom-0 left-0 z-40 shadow-lg sm:top-20
          bg-linear-to-b from-[#112138] to-[#1A3560]
          border-r border-white/10
          flex flex-col
          transition-[width] duration-300 ease-in-out overflow-hidden
          ${isOpen ? "w-64" : "w-0 sm:w-17"}
        `}
        aria-label="Sidebar"
      >
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2 space-y-0.5">
          {sidebarItems.map((item) => (
            <div key={item.id}>
              {/* Single link */}
              {!item.children &&
                (isOpen ? (
                  <NavLink
                    to={item.path!}
                    end={item.path === "/"}
                    className={({ isActive }) => `
                      relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                      transition-colors duration-150 ${focusRing}
                      ${isActive ? activeLink : inactiveLink}
                    `}
                  >
                    <span className="text-base shrink-0">
                      {navIcons[item.id]}
                    </span>
                    <span className="whitespace-nowrap">{item.text}</span>
                  </NavLink>
                ) : (
                  <Tooltip label={item.text}>
                    <NavLink
                      to={item.path!}
                      end={item.path === "/"}
                      aria-label={item.text}
                      className={({ isActive }) => `
                        relative flex items-center justify-center w-full py-2.5 rounded-lg text-base
                        transition-colors duration-150 ${focusRing}
                        ${isActive ? activeLink : inactiveLink}
                      `}
                    >
                      {navIcons[item.id]}
                    </NavLink>
                  </Tooltip>
                ))}

              {/* Dropdown */}
              {item.children &&
                (isOpen ? (
                  <>
                    <button
                      onClick={() => toggleMenu(item.text)}
                      className={`flex w-full items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${focusRing} ${inactiveLink}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-base shrink-0">
                          {navIcons[item.id]}
                        </span>
                        <span className="whitespace-nowrap">{item.text}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="rounded-full bg-[#FBDB1B] px-2 py-0.5 text-[10px] font-bold text-[#112138]">
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        )}

                        <FiChevronDown
                          size={13}
                          className={`shrink-0 transition-transform duration-300 ${
                            openMenus[item.text] ? "rotate-180" : ""
                          }`}
                        />
                      </div>
                    </button>

                    <div
                      className={`overflow-hidden transition-all duration-300 ${
                        openMenus[item.text] ? "max-h-60" : "max-h-0"
                      }`}
                    >
                      <div className="ml-3 mt-0.5 space-y-0.5 border-l border-white/10 pl-3 pb-1">
                        {item.children.map((child) => (
                          <NavLink
                            key={child.id}
                            to={child.path}
                            end
                            className={({ isActive }) => `
                              relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm
                              transition-colors duration-150 ${focusRing}
                              ${isActive ? activeChild : inactiveLink}
                            `}
                          >
                            <span className="text-sm shrink-0">
                              {navIcons[child.id]}
                            </span>
                            <span className="whitespace-nowrap">
                              {child.text}
                            </span>
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <CollapsedMenu
                    label={item.text}
                    icon={navIcons[item.id]}
                    badge={item.badge}
                    children={item.children}
                    open={flyoutId === item.id}
                    onToggle={() =>
                      setFlyoutId((current) => (current === item.id ? null : item.id))
                    }
                    inactiveLink={inactiveLink}
                    activeLink={activeLink}
                    focusRing={focusRing}
                  />
                ))}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          {isOpen ? (
            <div className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FBDB1B] text-xs font-bold text-[#112138]">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{displayName}</p>
                {roleLabel ? (
                  <p className="truncate text-[11px] text-[#B8C4D9]">{roleLabel}</p>
                ) : null}
              </div>
            </div>
          ) : (
            <Tooltip label={displayName}>
              <div className="flex justify-center py-1">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBDB1B] text-xs font-bold text-[#112138]">
                  {initials}
                </span>
              </div>
            </Tooltip>
          )}
        </div>
      </aside>
    </>
  );
};

export default AppSidebar;
