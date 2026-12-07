import { useState, type FC, type FormEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  Loader2,
  MapPin,
  Trash2,
  User as UserIcon,
  Users,
} from "lucide-react";

import Modal from "../../../components/Modal";
import EventBookingService from "../../../services/EventBookingService";
import VenueService from "../../../services/VenueService";
import type { EventBookingColumns } from "../../../interfaces/EventBookingColumns";
import {
  getStatusLabel,
  getStatusStyle,
  parseApiError,
} from "../../../interfaces/EventBookingHelpers";
import { getScheduleSummary } from "../../../interfaces/EventBookingSchedule";

interface EventBookingDeleteProps {
  isOpen: boolean;
  booking: EventBookingColumns | null;
  onClose: () => void;
  onSuccess: () => void;
  onNotify: (message: string, isFailed?: boolean) => void;
}

const GRADIENT = "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const MUTED = "text-[#5B6678]";
const VALUE = "text-[#112138]";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DELETE =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-60";

const EventBookingDelete = ({
  isOpen,
  booking,
  onClose,
  onSuccess,
  onNotify,
}: EventBookingDeleteProps) => {
  const [loading, setLoading] = useState(false);

  const handleDelete = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking || loading) return;

    try {
      setLoading(true);

      await EventBookingService.destroyEventBooking(booking.event_booking_id);

      onClose();
      onSuccess();
      onNotify("Event booking moved to Trash Bin!");
    } catch (error) {
      const { message } = parseApiError(
        error,
        "Something went wrong while deleting the event booking.",
      );

      onNotify(message, true);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  if (!isOpen || !booking) return null;

  /*
   * ASSUMPTION: optional fields that may not exist on EventBookingColumns.
   * Rows only render when a value is present; rename to match your type.
   */
  const extra = booking as EventBookingColumns & Record<string, any>;
  const venue = booking.venue as
    | (NonNullable<typeof booking.venue> & Record<string, any>)
    | undefined;

  const holdsSchedule =
    booking.status === "pending" || booking.status === "approved";

  const schedule = getScheduleSummary(booking);

  const office: string | undefined =
    extra.office?.office_name ?? extra.office?.office ?? extra.office_name;
  const attendees: number | undefined = extra.expected_attendees;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} showCloseButton>
      <form
        onSubmit={handleDelete}
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3 ring-1 ring-white/25">
              <Trash2 className="h-6 w-6 text-white" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white">
                Delete Event Booking
              </h1>
              <p className="mt-1 text-sm text-white/80">
                This booking will be moved to the Trash Bin and can be restored
                later.
              </p>
            </div>
          </div>
        </div>

        {/* Venue image */}
        <div className="relative h-56 w-full overflow-hidden rounded-2xl border-4 border-[#2E5A99] shadow-lg shadow-[#2E5A99]/20 sm:h-72">
          {venue?.venue_image && venue.venue_id ? (
            <img
              src={VenueService.getVenueImage(venue.venue_id)}
              alt={venue.venue}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center text-white/80"
              style={{ backgroundImage: GRADIENT }}
            >
              <MapPin size={40} />
              <span className="mt-2 text-sm">No venue image</span>
            </div>
          )}

          <span
            className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm ${getStatusStyle(
              booking.status,
            )}`}
          >
            {getStatusLabel(booking.status)}
          </span>
        </div>

        {/* Name */}
        <div className={CARD}>
          <p className="text-xs text-[#8A97B8]">
            Booking #{booking.event_booking_id}
          </p>

          <h2 className={`mt-0.5 text-xl font-bold ${VALUE}`}>
            {booking.purpose}
          </h2>

          {extra.description && (
            <p className={`mt-1 text-sm ${MUTED}`}>{extra.description}</p>
          )}
        </div>

        {/* Event + Requester */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className={CARD}>
            <SectionTitle
              icon={<MapPin size={18} className="text-[#2E5A99]" />}
              title="Event Information"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Venue">
                {venue?.venue ?? "Venue unavailable"}
              </InfoRow>

              {venue?.location && (
                <InfoRow label="Location">{venue.location}</InfoRow>
              )}

              {attendees !== undefined && (
                <InfoRow label="Expected attendees">
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={14} className="text-[#2E5A99]" />
                    {Number(attendees).toLocaleString()} persons
                  </span>
                </InfoRow>
              )}
            </div>
          </div>

          <div className={CARD}>
            <SectionTitle
              icon={<UserIcon size={18} className="text-[#2E5A99]" />}
              title="Requested By"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Full Name">
                {booking.requested_by || "Not specified"}
              </InfoRow>

              {office && (
                <InfoRow label="Office">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 size={14} className="text-[#2E5A99]" />
                    {office}
                  </span>
                </InfoRow>
              )}

              {extra.attachment_name && (
                <InfoRow label="Attachment">
                  <span className="inline-flex items-center gap-1.5 break-all">
                    <FileText size={14} className="shrink-0 text-[#2E5A99]" />
                    {extra.attachment_name}
                  </span>
                </InfoRow>
              )}
            </div>
          </div>
        </div>

        {/* Schedule */}
        <div className={CARD}>
          <SectionTitle
            icon={<CalendarDays size={18} className="text-[#2E5A99]" />}
            title="Schedule"
          />

          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <InfoRow label="Date">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} className="text-[#2E5A99]" />
                {schedule.dateText}
              </span>
            </InfoRow>

            <InfoRow label="Time">
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-[#2E5A99]" />
                {schedule.timeText}
              </span>
            </InfoRow>
          </div>
        </div>

        {/* Warning */}
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#B91C1C]" />

          <div className="text-sm text-[#B91C1C]">
            <p>
              Are you sure you want to delete this booking? It will be moved to
              the Trash Bin, where it can be restored if the schedule is still
              free.
            </p>

            {holdsSchedule && (
              <p className="mt-2 font-semibold">
                Deleting a {booking.status} booking releases its venue
                schedule.
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#E5E8EF] pt-6 sm:flex-row">
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            className={BTN_SECONDARY}
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className={BTN_DELETE}
          >
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Moving...
              </>
            ) : (
              <>
                <Trash2 size={17} />
                Move to Trash
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

const InfoRow: FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div>
    <p className={MUTED}>{label}</p>
    <p className={`font-medium ${VALUE}`}>{children}</p>
  </div>
);

export default EventBookingDelete;