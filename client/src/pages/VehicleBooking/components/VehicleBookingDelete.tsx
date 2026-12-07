import { useState, type FormEvent } from "react";
import { AlertTriangle, MapPin, Trash2 } from "lucide-react";

import Modal from "../../../components/Modal";
import CloseButton from "../../../components/Button/CloseButton";
import SubmitButton from "../../../components/Button/SubmitButton";
import VehicleBookingService from "../../../services/VehicleBookingService";
import type { VehicleBooking } from "../../../interfaces/VehicleBookingColumns";
import {
  formatDateRange,
  formatTime,
  getVehicleBookingErrorMessage,
  getVehicleStatusLabel,
  getVehicleStatusStyle,
} from "../../../interfaces/VehicleBookingHelpers";

interface VehicleBookingDeleteProps {
  isOpen: boolean;
  booking: VehicleBooking | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

const VehicleBookingDelete = ({
  isOpen,
  booking,
  onClose,
  onDeleted,
}: VehicleBookingDeleteProps) => {
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  const handleDelete = async (event: FormEvent) => {
    event.preventDefault();
    if (!booking || loading) return;

    try {
      setLoading(true);
      setServerError("");
      const response = await VehicleBookingService.delete(
        booking.vehicle_booking_id,
      );
      onDeleted(response.message || "Booking moved to Trash Bin.");
      onClose();
    } catch (error) {
      setServerError(
        getVehicleBookingErrorMessage(error) ||
          "The booking could not be moved to the Trash Bin.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !booking) return null;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} showCloseButton>
      <form onSubmit={handleDelete} className="space-y-6">
        <div className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] px-5 py-4 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="rounded-xl bg-white/15 p-3 text-white ring-1 ring-white/25">
            <Trash2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Delete Vehicle Booking</h1>
            <p className="mt-1 text-sm text-white/85">
              This request will move to the Vehicle Booking section of the Trash Bin and can be restored later.
            </p>
          </div>
        </div>

        {serverError ? (
          <p className="rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]">
            {serverError}
          </p>
        ) : null}

        <div className="rounded-2xl bg-white p-5 shadow-[0_6px_10px_rgba(0,0,0,0.12)] ring-1 ring-[#E5E8EF]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-[#8A97B8]">
                Booking #{booking.vehicle_booking_id}
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#112138]">
                {booking.purpose}
              </h2>
            </div>
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${getVehicleStatusStyle(
                booking.status,
              )}`}
            >
              {getVehicleStatusLabel(booking.status)}
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[#5B6678]">Destination</dt>
              <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-[#112138]">
                <MapPin size={14} className="text-[#2E5A99]" />
                {booking.destination}
              </dd>
            </div>
            <div>
              <dt className="text-[#5B6678]">Travel dates</dt>
              <dd className="mt-0.5 font-medium text-[#112138]">
                {formatDateRange(booking.travel_date, booking.expected_return_date)}
              </dd>
            </div>
            <div>
              <dt className="text-[#5B6678]">Requested by</dt>
              <dd className="mt-0.5 font-medium text-[#112138]">
                {booking.requested_by || "Not specified"}
              </dd>
            </div>
            <div>
              <dt className="text-[#5B6678]">Departure</dt>
              <dd className="mt-0.5 font-medium text-[#112138]">
                {formatTime(booking.departure_time)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#B91C1C]" />
          <p className="text-sm text-[#B91C1C]">
            Moving this booking to trash releases the vehicle and driver if they were assigned. Restore it from Trash Bin if the trip should continue.
          </p>
        </div>

        <div className="flex justify-end gap-3 border-t border-[#E5E8EF] pt-5">
          {!loading && <CloseButton label="Cancel" onClose={handleClose} />}
          <SubmitButton
            label="Move to Trash"
            loading={loading}
            loadingLabel="Moving..."
          />
        </div>
      </form>
    </Modal>
  );
};

export default VehicleBookingDelete;
