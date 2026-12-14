import { useState } from "react";
import {
  FiBookOpen,
  FiBriefcase,
  FiMapPin,
  FiShield,
  FiTrash2,
  FiTruck,
  FiUser,
  FiUsers,
} from "react-icons/fi";

import TrashBinTabs, { type TrashTab } from "./components/TrashBinTabs";

// Trash Sections
import RoleTrash from "./sections/RoleTrash";
import OfficeTrash from "./sections/OfficeTrash";
import UserTrash from "./sections/UserTrash";
import VenueTrash from "./sections/VenueTrash";
import EventBookingTrash from "./sections/EventBookingTrash";
import VehicleBookingTrash from "./sections/VehicleBookingTrash";
import VehicleTrash from "./sections/VehicleTrash";
import DriverTrash from "./sections/DriverTrash";

type TrashCategory =
  | "roles"
  | "offices"
  | "users"
  | "venues"
  | "event_bookings"
  | "vehicle_bookings"
  | "vehicles"
  | "drivers";

const categories: readonly TrashTab<TrashCategory>[] = [
  { id: "roles", label: "Roles", icon: <FiShield /> },
  { id: "offices", label: "Offices", icon: <FiBriefcase /> },
  { id: "users", label: "Users", icon: <FiUsers /> },
  { id: "venues", label: "Venues", icon: <FiMapPin /> },
  { id: "event_bookings", label: "Event Bookings", icon: <FiBookOpen /> },
  { id: "vehicle_bookings", label: "Vehicle Bookings", icon: <FiTruck /> },
  { id: "vehicles", label: "Vehicles", icon: <FiTruck /> },
  { id: "drivers", label: "Drivers", icon: <FiUser /> },
];

const TrashBinMainPage = () => {
  const [activeCategory, setActiveCategory] = useState<TrashCategory>("roles");

  const renderActiveSection = () => {
    switch (activeCategory) {
      case "roles":
        return <RoleTrash />;
      case "offices":
        return <OfficeTrash />;
      case "users":
        return <UserTrash />;
      case "venues":
        return <VenueTrash />;
      case "event_bookings":
        return <EventBookingTrash />;
      case "vehicle_bookings":
        return <VehicleBookingTrash />;
      case "vehicles":
        return <VehicleTrash />;
      case "drivers":
        return <DriverTrash />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* Page Header */}
      <header
        className="flex items-center gap-4 rounded-[28px] px-6 py-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] sm:gap-5 sm:px-8 sm:py-7"
        style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
      >
        <span
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#FFB800] ring-1 ring-white/25 sm:h-16 sm:w-16"
        >
          <FiTrash2 size={28} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold uppercase leading-tight tracking-wide text-[#FFB800] sm:text-base">
            FilSched
          </p>
          <h1 className="mt-0.5 text-2xl font-bold leading-[1.15] sm:text-[32px]">Trash Bin</h1>
          <p className="mt-1 text-sm leading-tight text-white/90 sm:text-lg">
            Restore a record or remove it permanently.
          </p>
        </div>
      </header>

      {/* Category Tabs */}
      <TrashBinTabs tabs={categories} active={activeCategory} onChange={setActiveCategory} />

      {/* Active Trash Section */}
      <section id="trash-panel" role="tabpanel" aria-labelledby={`trash-tab-${activeCategory}`}>
        {renderActiveSection()}
      </section>
    </div>
  );
};

export default TrashBinMainPage;