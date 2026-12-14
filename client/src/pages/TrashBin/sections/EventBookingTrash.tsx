import { useCallback, useEffect, useMemo, useState } from "react";
import { FiBookOpen, FiCalendar, FiClock, FiMapPin, FiUser } from "react-icons/fi";

import EventBookingService from "../../../services/EventBookingService";
import type { EventBookingColumns } from "../../../interfaces/EventBookingColumns";
import { useToastMessage } from "../../../hooks/useToastMessage";
import ToastMessage from "../../../components/ToastMessage/ToastMessage";
import {
  formatDate,
  formatDateRange,
  formatTime,
  getStatusLabel,
  getStatusStyle,
  parseApiError,
} from "../../../interfaces/EventBookingHelpers";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import TrashCard, { TrashCardGrid } from "../components/TrashCard";
import TrashSectionHeader from "../components/TrashSectionHeader";
import { TrashEmpty, TrashError, TrashLoading } from "../components/TrashStates";

const EventBookingTrash = () => {
  const [bookings, setBookings] = useState<EventBookingColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [bookingToDelete, setBookingToDelete] = useState<EventBookingColumns | null>(null);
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
      const response = await EventBookingService.loadTrashEventBookings();
      const data = response.data?.data ?? [];
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load trashed event bookings:", err);
      setError(
        parseApiError(err, "Unable to load trashed event bookings. Please try again.").message,
      );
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
        booking.requested_by?.toLowerCase().includes(keyword) ||
        booking.venue?.venue?.toLowerCase().includes(keyword) ||
        booking.office?.office_name?.toLowerCase().includes(keyword) ||
        booking.email?.toLowerCase().includes(keyword),
    );
  }, [bookings, search]);

  const handleRestore = async (booking: EventBookingColumns) => {
    if (restoringId) return;

    try {
      setRestoringId(booking.event_booking_id);
      await EventBookingService.restoreEventBooking(booking.event_booking_id);
      setBookings((previous) =>
        previous.filter((item) => item.event_booking_id !== booking.event_booking_id),
      );
      notify(`"${booking.purpose}" restored successfully!`);
    } catch (err) {
      // A schedule conflict comes back under venue_id
      const { message: apiMessage, fieldErrors } = parseApiError(
        err,
        "Failed to restore the event booking.",
      );
      notify(fieldErrors.venue_id ?? apiMessage, true);
    } finally {
      setRestoringId(null);
    }
  };

  const handleForceDelete = async () => {
    if (!bookingToDelete || deleting) return;

    try {
      setDeleting(true);
      await EventBookingService.forceDeleteEventBooking(bookingToDelete.event_booking_id);
      setBookings((previous) =>
        previous.filter((item) => item.event_booking_id !== bookingToDelete.event_booking_id),
      );
      notify(`"${bookingToDelete.purpose}" permanently deleted.`);
      setBookingToDelete(null);
    } catch (err) {
      notify(
        parseApiError(err, "Failed to permanently delete the event booking.").message,
        true,
      );
    } finally {
      setDeleting(false);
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
        icon={<FiBookOpen />}
        title="Trashed Event Bookings"
        description="Restore event bookings or delete them permanently."
        count={filteredBookings.length}
        noun="booking"
        loading={loading}
        onRefresh={loadTrash}
        search={search}
        onSearch={setSearch}
        placeholder="Search by purpose, venue, requestor, or office..."
      />

      {error && <TrashError message={error} onRetry={loadTrash} />}

      {loading ? (
        <TrashLoading label="Loading trashed event bookings..." />
      ) : filteredBookings.length === 0 ? (
        <TrashEmpty
          icon={<FiBookOpen />}
          title={search ? "No matching bookings" : "No trashed event bookings"}
          description={
            search ? "Try a different search keyword." : "Event bookings you delete will appear here."
          }
        />
      ) : (
        <TrashCardGrid>
          {filteredBookings.map((booking) => (
            <TrashCard
              key={booking.event_booking_id}
              eyebrow={`Booking #${booking.event_booking_id}`}
              title={booking.purpose}
              badge={
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                    booking.status,
                  )}`}
                >
                  {getStatusLabel(booking.status)}
                </span>
              }
              meta={[
                { icon: <FiMapPin />, text: booking.venue?.venue ?? "Venue unavailable" },
                { icon: <FiCalendar />, text: formatDateRange(booking.date_start, booking.date_end) },
                {
                  icon: <FiClock />,
                  text: `${formatTime(booking.time_start)} - ${formatTime(booking.time_end)}`,
                },
                {
                  icon: <FiUser />,
                  text: `${booking.requested_by}${
                    booking.office?.office_name ? ` • ${booking.office.office_name}` : ""
                  }`,
                },
              ]}
              footnote={`Moved to trash on ${formatDate(booking.updated_at)}`}
              restoring={restoringId === booking.event_booking_id}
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

export default EventBookingTrash;