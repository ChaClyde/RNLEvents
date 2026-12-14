import { useCallback, useEffect, useMemo, useState } from "react";
import { FiCalendar, FiClock, FiMapPin, FiTruck, FiUsers } from "react-icons/fi";

import type { VehicleBooking } from "../../../interfaces/VehicleBookingColumns";
import {
  formatDateRange,
  getVehicleStatusLabel,
  getVehicleStatusStyle,
  parseApiError,
} from "../../../interfaces/VehicleBookingHelpers";
import { useToastMessage } from "../../../hooks/useToastMessage";
import ToastMessage from "../../../components/ToastMessage/ToastMessage";
import VehicleBookingService from "../../../services/VehicleBookingService";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import TrashCard, { TrashCardGrid } from "../components/TrashCard";
import TrashSectionHeader from "../components/TrashSectionHeader";
import { TrashEmpty, TrashError, TrashLoading } from "../components/TrashStates";

const VehicleBookingTrash = () => {
  const [bookings, setBookings] = useState<VehicleBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [bookingToDelete, setBookingToDelete] = useState<VehicleBooking | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { message, isVisible, showToastMessage, closeToastMessage } = useToastMessage("", false);
  const [toastIsFailed, setToastIsFailed] = useState(false);

  const notify = useCallback(
    (text: string, isFailed = false) => {
      setToastIsFailed(isFailed);
      showToastMessage(text);
    },
    [showToastMessage],
  );

  const loadTrash = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await VehicleBookingService.getTrash();
      const data = response.data ?? [];
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(parseApiError(err, "Unable to load trashed vehicle bookings.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const filteredBookings = useMemo(() => {
    const keyword = search.toLowerCase().trim();
    if (!keyword) return bookings;
    return bookings.filter(
      (booking) =>
        booking.purpose?.toLowerCase().includes(keyword) ||
        booking.destination?.toLowerCase().includes(keyword) ||
        booking.requested_by?.toLowerCase().includes(keyword),
    );
  }, [bookings, search]);

  const handleRestore = async (booking: VehicleBooking) => {
    try {
      setRestoringId(booking.vehicle_booking_id);
      await VehicleBookingService.restore(booking.vehicle_booking_id);
      setBookings((previous) =>
        previous.filter((item) => item.vehicle_booking_id !== booking.vehicle_booking_id),
      );
      notify(`"${booking.purpose}" restored successfully!`);
    } catch (err) {
      notify(parseApiError(err).message, true);
    } finally {
      setRestoringId(null);
    }
  };

  const handleForceDelete = async () => {
    if (!bookingToDelete || deleting) return;

    try {
      setDeleting(true);
      await VehicleBookingService.forceDelete(bookingToDelete.vehicle_booking_id);
      setBookings((previous) =>
        previous.filter((item) => item.vehicle_booking_id !== bookingToDelete.vehicle_booking_id),
      );
      notify(`"${bookingToDelete.purpose}" permanently deleted.`);
    } catch (err) {
      notify(parseApiError(err).message, true);
    } finally {
      setDeleting(false);
      setBookingToDelete(null);
    }
  };

  return (
    <div className="space-y-5">
      <ToastMessage
        message={message}
        isVisible={isVisible}
        isFailed={toastIsFailed}
        onClose={closeToastMessage}
      />

      <TrashSectionHeader
        icon={<FiTruck />}
        title="Trashed Vehicle Bookings"
        description="Restore or permanently delete removed vehicle bookings."
        count={filteredBookings.length}
        noun="booking"
        loading={loading}
        onRefresh={loadTrash}
        search={search}
        onSearch={setSearch}
        placeholder="Search by purpose, destination, or requestor..."
      />

      {error && <TrashError message={error} onRetry={loadTrash} />}

      {loading ? (
        <TrashLoading label="Loading trashed vehicle bookings..." />
      ) : filteredBookings.length === 0 ? (
        <TrashEmpty
          icon={<FiTruck />}
          title={search ? "No matching bookings" : "No trashed vehicle bookings"}
          description={
            search ? "No bookings match your search." : "Deleted vehicle bookings will appear here."
          }
        />
      ) : (
        <TrashCardGrid>
          {filteredBookings.map((booking) => (
            <TrashCard
              key={booking.vehicle_booking_id}
              title={booking.purpose}
              subtitle={booking.requested_by}
              badge={
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${getVehicleStatusStyle(
                    booking.status,
                  )}`}
                >
                  {getVehicleStatusLabel(booking.status)}
                </span>
              }
              meta={[
                { icon: <FiMapPin />, text: booking.destination },
                {
                  icon: <FiCalendar />,
                  text: formatDateRange(booking.travel_date, booking.expected_return_date),
                },
                { icon: <FiClock />, text: `Departs ${booking.departure_time}` },
                { icon: <FiUsers />, text: `${booking.passenger_count} passengers` },
              ]}
              restoring={restoringId === booking.vehicle_booking_id}
              disabled={restoringId !== null || deleting}
              onRestore={() => handleRestore(booking)}
              onDelete={() => setBookingToDelete(booking)}
            />
          ))}
        </TrashCardGrid>
      )}

      <PermanentDeleteModal
        open={bookingToDelete !== null}
        itemName={bookingToDelete?.purpose ?? ""}
        busy={deleting}
        onCancel={() => setBookingToDelete(null)}
        onConfirm={handleForceDelete}
      />
    </div>
  );
};

export default VehicleBookingTrash;