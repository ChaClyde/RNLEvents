import { useState } from "react";
import {
  FiShield,
  FiBriefcase,
  FiUsers,
  FiMapPin,
  FiBookOpen,
  FiTruck,
  FiUser,
} from "react-icons/fi";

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

const TrashBinMainPage = () => {
  const [activeCategory, setActiveCategory] = useState<TrashCategory>("roles");

  const categories = [
    { id: "roles", label: "Roles", icon: <FiShield /> },
    { id: "offices", label: "Offices", icon: <FiBriefcase /> },
    { id: "users", label: "Users", icon: <FiUsers /> },
    { id: "venues", label: "Venues", icon: <FiMapPin /> },
    { id: "event_bookings", label: "Event Bookings", icon: <FiBookOpen /> },
    { id: "vehicle_bookings", label: "Vehicle Bookings", icon: <FiTruck /> },
    { id: "vehicles", label: "Vehicles", icon: <FiTruck /> },
    { id: "drivers", label: "Drivers", icon: <FiUser /> },
  ] as const;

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
    <div className="space-y-6 p-4 sm:p-6">
      {/* Page Header */}
      <header
        className="rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
        style={{ backgroundImage: "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)" }}
      >
        <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
          FilSched
        </p>
        <h1 className="mt-1 text-[32px] font-bold leading-[1.15]">Trash Bin</h1>
        <p className="mt-1 text-lg leading-tight text-white">
          Restore a record or remove it permanently.
        </p>
      </header>

      {/* Category Tabs */}
      <div className="rounded-2xl bg-white p-3 shadow-[0_4px_14px_rgba(0,37,131,0.06)] ring-1 ring-[#E5E8EF]">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {categories.map((category) => {
            const isActive = activeCategory === category.id;

            return (
              <button
                key={category.id}
                type="button"
                onClick={() => setActiveCategory(category.id)}
                className={`
                  flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5
                  text-sm font-medium transition-all duration-200
                  ${
                    isActive
                      ? "bg-[#002583] text-white shadow-md"
                      : "bg-[#F1F4FA] text-[#1B3A80] hover:bg-[#E3EBFF]"
                  }
                `}
              >
                <span className="text-base">{category.icon}</span>
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Trash Section */}
      <div>{renderActiveSection()}</div>
    </div>
  );
};

export default TrashBinMainPage;
