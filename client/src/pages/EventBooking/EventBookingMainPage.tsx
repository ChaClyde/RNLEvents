import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiAlertCircle, FiX } from "react-icons/fi";

import EventBookingService from "../../services/EventBookingService";
import VenueService from "../../services/VenueService";
import OfficeService from "../../services/OfficeService";

import type {
  EventBookingColumns,
  EventBookingFormData,
} from "../../interfaces/EventBookingColumns";
import type { EventBookingAttachmentDraft } from "./components/EventBookingForm";
import type { VenueColumns } from "../../interfaces/VenueColumns";
import type { OfficeColumns } from "../../interfaces/OfficeColumns";
import { isFinancialTurn, parseApiError } from "../../interfaces/EventBookingHelpers";
import { useAuth } from "../../contexts/AuthContext";

import { useToastMessage } from "../../hooks/useToastMessage";
import { usePermissions } from "../../hooks/usePermissions";
import { ApprovalPipeline, Permission } from "../../permissions/constants";
import ToastMessage from "../../components/ToastMessage/ToastMessage";

import EventBookingList from "./components/EventBookingList";
import EventBookingAdd from "./components/EventBookingAdd";
import EventBookingEdit from "./components/EventBookingEdit";
import EventBookingView from "./components/EventBookingView";
import EventBookingDelete from "./components/EventBookingDelete";

// ========================================
// HELPER FUNCTIONS
// ========================================

// Reads { message, data } responses (bookings and venues)
const getResponseData = <T,>(response: unknown): T => {
  const result = response as {
    data?: {
      data?: T;
    };
  };

  return result?.data?.data as T;
};

const getErrorMessage = (error: unknown): string => {
  const err = error as {
    response?: {
      data?: {
        message?: string;
        errors?: Record<string, string[]>;
      };
    };
    message?: string;
  };

  const validationErrors = err.response?.data?.errors;

  if (validationErrors) {
    const firstError = Object.values(validationErrors).flat()[0];

    if (firstError) return firstError;
  }

  return (
    err.response?.data?.message ||
    err.message ||
    "Something went wrong. Please try again."
  );
};

// ========================================
// MAIN PAGE
// ========================================

const EventBookingMainPage = () => {
  // --------------------------------------
  // STATES
  // --------------------------------------

  const [bookings, setBookings] = useState<EventBookingColumns[]>([]);
  const [venues, setVenues] = useState<VenueColumns[]>([]);
  const [offices, setOffices] = useState<OfficeColumns[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const [editBooking, setEditBooking] = useState<EventBookingColumns | null>(
    null,
  );
  const [isUpdating, setIsUpdating] = useState(false);

  const [viewBooking, setViewBooking] = useState<EventBookingColumns | null>(
    null,
  );
  const [searchParams] = useSearchParams();
  const [isActing, setIsActing] = useState(false);
  const { can, hasEmergencyBypass } = usePermissions();
  const { user } = useAuth();

  const { message, isVisible, showToastMessage, closeToastMessage } =
    useToastMessage("", false);

  const [toastIsFailed, setToastIsFailed] = useState(false);

  const notify = useCallback(
    (text: string, isFailed = false) => {
      setToastIsFailed(isFailed);
      showToastMessage(text);
    },
    [showToastMessage],
  );

  // --------------------------------------
  // LOAD EVENT BOOKINGS
  // --------------------------------------

  const loadBookings = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const response = await EventBookingService.loadEventBookings();
      const data = getResponseData<EventBookingColumns[]>(response);

      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  // --------------------------------------
  // LOAD VENUES AND OFFICES
  // Venues come back as { message, data }.
  // Offices come back as { offices } (a different shape).
  // --------------------------------------

  const loadFormOptions = useCallback(async () => {
    try {
      const [venueResponse, officeResponse] = await Promise.all([
        VenueService.loadVenues(),
        OfficeService.loadOffices(),
      ]);

      const venueData = getResponseData<VenueColumns[]>(venueResponse);
      const officeData = officeResponse.data?.offices;

      setVenues(Array.isArray(venueData) ? venueData : []);

      if (Array.isArray(officeData)) {
        setOffices(officeData as OfficeColumns[]);
      } else {
        setOffices([]);
        setError("Unable to load offices. Please refresh the page.");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    const id = Number(searchParams.get("booking"));
    if (!id) return;
    const match = bookings.find((booking) => booking.event_booking_id === id);
    if (match) setViewBooking(match);
  }, [bookings, searchParams]);

  useEffect(() => {
    loadBookings();
    loadFormOptions();
  }, [loadBookings, loadFormOptions]);

  // --------------------------------------
  // CREATE
  // Errors are re-thrown so the modal can show them under its fields.
  // --------------------------------------

  const syncAttachment = async (
    eventBookingId: number,
    attachment: EventBookingAttachmentDraft,
    existingId?: number,
  ) => {
    if (attachment.removeExisting && existingId) {
      await EventBookingService.deleteAttachment(eventBookingId, existingId);
    }

    if (attachment.file) {
      setUploadProgress(0);
      await EventBookingService.uploadAttachment(
        eventBookingId,
        attachment.file,
        setUploadProgress,
      );
    }
  };

  const handleAddBooking = async (
    data: EventBookingFormData,
    attachment: EventBookingAttachmentDraft,
  ) => {
    try {
      setIsSubmitting(true);
      setUploadProgress(null);

      const created = await EventBookingService.storeEventBooking(
        hasEmergencyBypass ? { ...data, emergency_bypass: true } : data,
      );
      await syncAttachment(created.data.data.event_booking_id, attachment);

      setIsAddOpen(false);
      notify("Event booking submitted successfully!");

      await loadBookings();
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  // --------------------------------------
  // UPDATE
  // --------------------------------------

  const handleUpdateBooking = async (
    event_booking_id: number,
    data: EventBookingFormData,
    attachment: EventBookingAttachmentDraft,
  ) => {
    try {
      setIsUpdating(true);
      setUploadProgress(null);

      await EventBookingService.updateEventBooking(event_booking_id, data);
      await syncAttachment(
        event_booking_id,
        attachment,
        editBooking?.attachments?.[0]?.attachment_id,
      );

      setEditBooking(null);
      notify("Event booking updated successfully!");

      await loadBookings();
    } finally {
      setIsUpdating(false);
      setUploadProgress(null);
    }
  };

  // --------------------------------------
  // DELETE
  // --------------------------------------

  const [deleteBooking, setDeleteBooking] = useState<EventBookingColumns | null>(
    null,
  );

  const handleRefresh = async () => {
    await Promise.all([loadBookings(), loadFormOptions()]);
  };

  const bookingPermissionContext = (booking: EventBookingColumns) => ({
    officeId: booking.office_id,
    ownerId: booking.requested_by_user_id ?? booking.requester?.user_id,
    approvalStage: booking.approval_stage,
    approvalPipeline: ApprovalPipeline.EVENT,
  });

  const canApproveBooking = (booking: EventBookingColumns) =>
    booking.status === "pending" &&
    can(Permission.EVENT_APPROVALS_APPROVE, bookingPermissionContext(booking)) &&
    isFinancialTurn(user?.role?.slug, booking);

  const canCancelBooking = (booking: EventBookingColumns) =>
    (booking.status === "pending" || booking.status === "returned") &&
    can(Permission.EVENT_BOOKINGS_EDIT, bookingPermissionContext(booking));

  const handleStatusChange = async (
    booking: EventBookingColumns,
    status: "approved" | "rejected" | "cancelled" | "returned" | "resubmitted",
    extra: { approval_remarks?: string; cancellation_reason?: string },
  ) => {
    try {
      setIsActing(true);

      const response = await EventBookingService.updateEventBookingStatus(
        booking.event_booking_id,
        { status, ...extra },
      );

      const updated = getResponseData<EventBookingColumns>(response);
      setViewBooking(updated);
      notify(response.data.message);
      await loadBookings();
    } catch (err) {
      notify(parseApiError(err).message, true);
    } finally {
      setIsActing(false);
    }
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="min-h-screen bg-transparent p-4 text-gray-800 transition-colors sm:p-6">
      <ToastMessage
        message={message}
        isVisible={isVisible}
        isFailed={toastIsFailed}
        onClose={closeToastMessage}
      />

      <div className="mx-auto max-w-[1600px] space-y-6">
        {/* The banner, Refresh and New Event Booking button live inside EventBookingList */}

        {/* LOAD ERROR */}
        {error && (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            <FiAlertCircle className="mt-0.5 shrink-0" size={18} />

            <div className="flex-1">{error}</div>

            <button
              type="button"
              onClick={() => setError("")}
              className="shrink-0"
            >
              <FiX size={17} />
            </button>
          </div>
        )}

        {/* EVENT BOOKING LIST (banner, stats, filters and table) */}
        <EventBookingList
          bookings={bookings}
          loading={isLoading}
          onAdd={
            can(Permission.EVENT_BOOKINGS_CREATE) || hasEmergencyBypass
              ? () => setIsAddOpen(true)
              : undefined
          }
          addLabel={hasEmergencyBypass ? "Emergency Booking" : "Add Booking"}
          onRefresh={handleRefresh}
          onView={setViewBooking}
          onEdit={setEditBooking}
          onDelete={setDeleteBooking}
          isAwaitingReview={canApproveBooking}
        />
      </div>

      {/* ADD MODAL */}
      {isAddOpen && (
        <EventBookingAdd
          venues={venues}
          offices={offices}
          onClose={() => setIsAddOpen(false)}
          onSubmit={handleAddBooking}
          isSubmitting={isSubmitting}
          uploadProgress={uploadProgress}
          emergency={hasEmergencyBypass}
        />
      )}

      {/* EDIT MODAL */}
      {editBooking && (
        <EventBookingEdit
          key={editBooking.event_booking_id}
          booking={editBooking}
          venues={venues}
          offices={offices}
          onClose={() => setEditBooking(null)}
          onView={() => setViewBooking(editBooking)}
          onSubmit={handleUpdateBooking}
          isSubmitting={isUpdating}
          uploadProgress={uploadProgress}
        />
      )}

      <EventBookingDelete
        isOpen={deleteBooking !== null}
        booking={deleteBooking}
        onClose={() => setDeleteBooking(null)}
        onSuccess={() => void loadBookings()}
        onNotify={notify}
      />

      {viewBooking && (
        <EventBookingView
          booking={viewBooking}
          onClose={() => setViewBooking(null)}
          canApprove={canApproveBooking(viewBooking)}
          canCancel={canCancelBooking(viewBooking)}
          canResend={
            viewBooking.status === "returned" &&
            viewBooking.requested_by_user_id === user?.user_id
          }
          isActing={isActing}
          onApprove={(remarks) =>
            handleStatusChange(viewBooking, "approved", {
              approval_remarks: remarks || undefined,
            })
          }
          onReturn={(reason) =>
            handleStatusChange(viewBooking, "returned", {
              approval_remarks: reason,
            })
          }
          onResend={() => handleStatusChange(viewBooking, "resubmitted", {})}
          onReject={(remarks) =>
            handleStatusChange(viewBooking, "rejected", {
              approval_remarks: remarks,
            })
          }
          onCancel={(reason) =>
            handleStatusChange(viewBooking, "cancelled", {
              cancellation_reason: reason,
            })
          }
        />
      )}
    </div>
  );
};

export default EventBookingMainPage;