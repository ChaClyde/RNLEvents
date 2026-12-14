import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiRefreshCw } from "react-icons/fi";
import { toast } from "sonner";

import type {
  VehicleBooking,
  VehicleBookingDriver,
  VehicleBookingOffice,
  VehicleBookingVehicle,
} from "../../interfaces/VehicleBookingColumns";

import {
  canApproveVehicleBooking,
  canAssignVehicle,
  getVehicleBookingErrorMessage,
  isRequesterEditable,
} from "../../interfaces/VehicleBookingHelpers";

import VehicleBookingService from "../../services/VehicleBookingService";
import OfficeService from "../../services/OfficeService";

import { useAuth } from "../../contexts/AuthContext";
import { usePermissions } from "../../hooks/usePermissions";
import { ApprovalPipeline, Permission } from "../../permissions/constants";

import VehicleBookingAdd from "./components/VehicleBookingAdd";
import VehicleBookingEdit from "./components/VehicleBookingEdit";
import VehicleBookingView from "./components/VehicleBookingView";
import VehicleBookingList from "./components/VehicleBookingList";
import VehicleBookingDelete from "./components/VehicleBookingDelete";

type PageMode = "list" | "add" | "edit" | "view";

const VehicleBookingMainPage: React.FC = () => {
  const { can, hasEmergencyBypass } = usePermissions();
  const { user } = useAuth();

  // =====================================================
  // STATES
  // =====================================================

  const [bookings, setBookings] = useState<VehicleBooking[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<VehicleBooking | null>(
    null,
  );
  const [pageMode, setPageMode] = useState<PageMode>("list");
  const [searchParams] = useSearchParams();
  const openedFromLog = useRef(false);

  const [loading, setLoading] = useState(false);
  const [isActing, setIsActing] = useState(false);

  const [offices, setOffices] = useState<VehicleBookingOffice[]>([]);
  const [vehicles, setVehicles] = useState<VehicleBookingVehicle[]>([]);
  const [drivers, setDrivers] = useState<VehicleBookingDriver[]>([]);

  // =====================================================
  // PERMISSIONS
  // The server decides in the end. These only show or hide buttons.
  // =====================================================

  const canCreate =
    can(Permission.VEHICLE_BOOKINGS_CREATE) || hasEmergencyBypass;
  const canEdit = can(Permission.VEHICLE_BOOKINGS_EDIT);
  const canDelete = can(Permission.VEHICLE_BOOKINGS_DELETE);

  const bookingContext = (booking: VehicleBooking) => ({
    officeId: booking.office_id,
    ownerId: booking.requested_by_user_id ?? booking.requester?.user_id,
    approvalStage: booking.approval_stage,
    approvalPipeline: ApprovalPipeline.VEHICLE,
  });

  // Only the role whose turn it is can approve or reject
  const canApproveBooking = (booking: VehicleBooking) =>
    booking.status === "pending" &&
    can(Permission.VEHICLE_APPROVALS_APPROVE, bookingContext(booking));

  const canCancelBooking = (booking: VehicleBooking) =>
    (booking.status === "pending" || booking.status === "approved") &&
    can(Permission.VEHICLE_BOOKINGS_EDIT, bookingContext(booking));

  // =====================================================
  // LOAD BOOKINGS
  // =====================================================

  const loadBookings = useCallback(async () => {
    try {
      setLoading(true);

      const response = await VehicleBookingService.getAll();

      setBookings(Array.isArray(response.data) ? response.data : []);
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  // =====================================================
  // LOAD VEHICLES, DRIVERS AND OFFICES
  // =====================================================

  useEffect(() => {
    let active = true;

    const loadOptions = async () => {
      const [vehicleResult, driverResult, officeResult] =
        await Promise.allSettled([
          VehicleBookingService.getVehicles(),
          VehicleBookingService.getDrivers(),
          OfficeService.loadOffices(),
        ]);

      if (!active) return;

      if (vehicleResult.status === "fulfilled") {
        const data = vehicleResult.value.data;
        setVehicles(Array.isArray(data) ? data : []);
      } else {
        toast.error(
          `Unable to load vehicles: ${getVehicleBookingErrorMessage(
            vehicleResult.reason,
          )}`,
        );
      }

      if (driverResult.status === "fulfilled") {
        const data = driverResult.value.data;
        setDrivers(Array.isArray(data) ? data : []);
      } else {
        toast.error(
          `Unable to load drivers: ${getVehicleBookingErrorMessage(
            driverResult.reason,
          )}`,
        );
      }

      // Offices only matter to roles that can book for any office, so a
      // failure here is not an error for everyone else
      if (officeResult.status === "fulfilled") {
        const list: unknown = officeResult.value.data?.offices;
        setOffices(Array.isArray(list) ? (list as VehicleBookingOffice[]) : []);
      }
    };

    void loadOptions();

    return () => {
      active = false;
    };
  }, []);

  // =====================================================
  // MODALS
  // =====================================================

  const handleCloseModal = () => {
    if (isActing) return;

    setPageMode("list");
    setSelectedBooking(null);
  };

  useEffect(() => {
    const id = Number(searchParams.get("booking"));
    if (!id || openedFromLog.current) return;
    const match = bookings.find((booking) => booking.vehicle_booking_id === id);
    if (!match) return;
    openedFromLog.current = true;
    void handleView(match);
  }, [bookings, searchParams]);

  const handleView = async (booking: VehicleBooking) => {
    try {
      setLoading(true);

      const response = await VehicleBookingService.getById(
        booking.vehicle_booking_id,
      );

      setSelectedBooking(response.data);
      setPageMode("view");
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (booking: VehicleBooking) => {
    if (!isRequesterEditable(booking)) {
      toast.error("This booking can no longer be edited.");
      return;
    }

    try {
      setLoading(true);
      const response = await VehicleBookingService.getById(
        booking.vehicle_booking_id,
      );
      const full = response.data;

      if (!isRequesterEditable(full)) {
        toast.error("This booking can no longer be edited.");
        return;
      }

      setSelectedBooking(full);
      setPageMode("edit");
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleSaved = async () => {
    setPageMode("list");
    setSelectedBooking(null);

    await loadBookings();
  };

  // =====================================================
  // DELETE
  // =====================================================

  const [deleteBooking, setDeleteBooking] = useState<VehicleBooking | null>(
    null,
  );

  // =====================================================
  // APPROVE / REJECT / CANCEL / ASSIGN
  // =====================================================

  const handleApprove = async () => {
    if (!selectedBooking) return;

    if (!canApproveVehicleBooking(selectedBooking)) {
      toast.error(
        "This booking cannot be approved yet. Assign a vehicle and a driver first.",
      );
      return;
    }

    try {
      setIsActing(true);

      const response = await VehicleBookingService.updateStatus(
        selectedBooking.vehicle_booking_id,
        { status: "approved" },
      );

      toast.success(response.message || "Booking approved.");
      setSelectedBooking(response.data);

      await loadBookings();
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setIsActing(false);
    }
  };

  const handleReturn = async (reason: string) => {
    if (!selectedBooking) return;

    try {
      setIsActing(true);
      const response = await VehicleBookingService.updateStatus(
        selectedBooking.vehicle_booking_id,
        { status: "returned", approval_remarks: reason.trim() },
      );
      toast.success(response.message || "Booking returned.");
      setSelectedBooking(response.data);
      await loadBookings();
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setIsActing(false);
    }
  };

  const handleResend = async () => {
    if (!selectedBooking) return;

    try {
      setIsActing(true);
      const response = await VehicleBookingService.updateStatus(
        selectedBooking.vehicle_booking_id,
        { status: "resubmitted" },
      );
      toast.success(response.message || "Booking sent back for approval.");
      setSelectedBooking(response.data);
      await loadBookings();
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setIsActing(false);
    }
  };

  const handleReject = async (remarks: string) => {
    if (!selectedBooking) return;

    try {
      setIsActing(true);

      const response = await VehicleBookingService.updateStatus(
        selectedBooking.vehicle_booking_id,
        { status: "rejected", approval_remarks: remarks.trim() },
      );

      toast.success(response.message || "Booking rejected.");
      setSelectedBooking(response.data);

      await loadBookings();
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setIsActing(false);
    }
  };

  const handleCancelBooking = async (reason: string) => {
    if (!selectedBooking) return;

    try {
      setIsActing(true);

      const response = await VehicleBookingService.updateStatus(
        selectedBooking.vehicle_booking_id,
        { status: "cancelled", cancellation_reason: reason.trim() },
      );

      toast.success(response.message || "Booking cancelled.");
      setSelectedBooking(response.data);

      await loadBookings();
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setIsActing(false);
    }
  };

  const handleAssign = async (vehicleId: number, driverId: number) => {
    if (!selectedBooking) return;

    if (!canAssignVehicle(selectedBooking)) {
      toast.error(
        "Vehicle assignment is only allowed at the Vehicle Admin and Super Admin stages.",
      );
      return;
    }

    try {
      setIsActing(true);

      const response = await VehicleBookingService.assign(
        selectedBooking.vehicle_booking_id,
        { vehicle_id: vehicleId, driver_id: driverId },
      );

      toast.success(response.message || "Vehicle and driver assigned.");
      setSelectedBooking(response.data);

      await loadBookings();
    } catch (error: unknown) {
      toast.error(getVehicleBookingErrorMessage(error));
    } finally {
      setIsActing(false);
    }
  };

  // =====================================================
  // SELECTED BOOKING CONDITIONS
  // =====================================================

  const canApproveSelected =
    selectedBooking !== null && canApproveBooking(selectedBooking);

  const canAssignSelected =
    selectedBooking !== null &&
    canApproveBooking(selectedBooking) &&
    canAssignVehicle(selectedBooking);

  const canCancelSelected =
    selectedBooking !== null && canCancelBooking(selectedBooking);

  // =====================================================
  // RENDER
  // =====================================================

  const officeHeadBookings = bookings.filter(
    (booking) =>
      booking.approval_stage === "office_head" ||
      (booking.emergency_bypass &&
        booking.requested_by_user_id === user?.user_id),
  );

  return (
    <>
      <div className="min-h-screen bg-transparent p-4 text-gray-800 transition-colors sm:p-6">
        <div className="mx-auto max-w-[1600px] space-y-6">
          <header
            className="flex flex-col gap-4 rounded-[28px] px-8 py-7 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)] lg:flex-row lg:items-center lg:justify-between"
            style={{ backgroundImage: "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}
          >
            <div>
              <p className="text-base font-extrabold uppercase leading-tight tracking-wide text-[#FFB800]">
                FilSched
              </p>
              <h1 className="text-[32px] font-bold leading-[1.15]">Trip Booking List</h1>
              <p className="text-lg leading-tight text-white">
                {hasEmergencyBypass
                  ? "Ordinary requests stay here until the Unit Head approves them. An emergency booking is saved here and goes straight to Admin Approvals."
                  : "Requests stay here until the Unit Head approves them. After that they move to Vehicle Approvals."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadBookings()}
                disabled={loading || isActing}
                className="inline-flex items-center gap-3 rounded-full bg-white py-3 pl-3 pr-6 text-sm font-bold text-[#1B3A80] shadow-sm transition hover:bg-[#F1F4FA] disabled:opacity-70"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2F63D4] text-white">
                  <FiRefreshCw className={loading ? "animate-spin" : ""} size={14} />
                </span>
                Refresh
              </button>
            </div>
          </header>

          <VehicleBookingList
            bookings={officeHeadBookings}
            loading={loading}
            canEdit={canEdit}
            canDelete={canDelete && !isActing}
            onView={handleView}
            onEdit={handleEdit}
            onDelete={setDeleteBooking}
            onAdd={canCreate ? () => setPageMode("add") : undefined}
            addLabel={hasEmergencyBypass ? "Emergency Booking" : "Add Booking"}
          />
        </div>
      </div>

      <VehicleBookingDelete
        isOpen={deleteBooking !== null}
        booking={deleteBooking}
        onClose={() => setDeleteBooking(null)}
        onDeleted={(message) => {
          toast.success(message);
          void loadBookings();
        }}
      />

      {pageMode === "add" && (
        <VehicleBookingAdd
          isOpen
          offices={offices}
          vehicles={vehicles}
          drivers={drivers}
          onClose={handleCloseModal}
          onSuccess={handleSaved}
          emergency={hasEmergencyBypass}
        />
      )}

      {pageMode === "edit" && selectedBooking && (
        <VehicleBookingEdit
          isOpen
          booking={selectedBooking}
          offices={offices}
          vehicles={vehicles}
          drivers={drivers}
          onClose={handleCloseModal}
          onSuccess={handleSaved}
        />
      )}

      {pageMode === "view" && selectedBooking && (
        <VehicleBookingView
          isOpen
          booking={selectedBooking}
          vehicles={vehicles}
          drivers={drivers}
          canApprove={canApproveSelected}
          canCancel={canCancelSelected}
          canResend={
            selectedBooking.status === "returned" &&
            selectedBooking.requested_by_user_id === user?.user_id
          }
          canAssign={canAssignSelected}
          isActing={isActing}
          onClose={handleCloseModal}
          onApprove={handleApprove}
          onReject={handleReject}
          onReturn={handleReturn}
          onResend={handleResend}
          onCancelBooking={handleCancelBooking}
          onAssign={handleAssign}
        />
      )}
    </>
  );
};

export default VehicleBookingMainPage;