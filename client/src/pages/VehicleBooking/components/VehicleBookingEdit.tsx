import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import type {
  VehicleBooking,
  VehicleBookingDriver,
  VehicleBookingFormData,
  VehicleBookingOffice,
  VehicleBookingVehicle,
} from "../../../interfaces/VehicleBookingColumns";

import VehicleBookingService from "../../../services/VehicleBookingService";

import {
  getApiErrorMessage,
  getApiValidationErrors,
  mapBookingToForm,
  type VehicleBookingFieldErrors,
} from "../../../interfaces/VehicleBookingHelpers";

import VehicleBookingForm from "./VehicleBookingForm";

interface VehicleBookingEditProps {
  booking: VehicleBooking;
  isOpen: boolean;
  offices?: VehicleBookingOffice[];
  vehicles?: VehicleBookingVehicle[];
  drivers?: VehicleBookingDriver[];
  onClose: () => void;
  onSuccess: () => void;
}

const VehicleBookingEdit: React.FC<VehicleBookingEditProps> = ({
  booking,
  isOpen,
  offices = [],
  vehicles = [],
  drivers = [],
  onClose,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);
  const [serverErrors, setServerErrors] = useState<VehicleBookingFieldErrors>(
    {},
  );

  const initialData = useMemo(() => mapBookingToForm(booking), [booking]);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const savedLetter = booking.attachments?.[0] ?? null;

  const handleSubmit = async (
    data: VehicleBookingFormData,
    letter: File | null,
    letterChange?: { removeExisting: boolean },
  ) => {
    try {
      setLoading(true);
      setServerErrors({});

      const response = await VehicleBookingService.update(
        booking.vehicle_booking_id,
        data,
      );

      if (letter) {
        await VehicleBookingService.uploadLetter(
          booking.vehicle_booking_id,
          letter,
        );
      } else if (letterChange?.removeExisting && savedLetter) {
        await VehicleBookingService.deleteLetter(
          booking.vehicle_booking_id,
          savedLetter.attachment_id,
        );
      }

      toast.success(
        response.message || "Vehicle booking updated successfully.",
      );

      onSuccess();
      onClose();
    } catch (error: unknown) {
      const fieldErrors = getApiValidationErrors(error);

      setServerErrors(fieldErrors);

      toast.error(
        Object.values(fieldErrors).find(Boolean) || getApiErrorMessage(error),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <VehicleBookingForm
      title="Edit Vehicle Booking"
      subtitle="Update this vehicle booking. The request stays in its current approval step."
      notice={{
        title: "Update Booking Notice",
        text: "Saving these changes updates the existing request. It does not create a new booking.",
      }}
      initialData={initialData}
      offices={offices}
      vehicles={vehicles}
      drivers={drivers}
      serverErrors={serverErrors}
      loading={loading}
      submitLabel="Save Changes"
      submittingLabel="Saving..."
      bookingId={booking.vehicle_booking_id}
      existingLetter={savedLetter}
      onSubmit={handleSubmit}
      onCancel={onClose}
    />
  );
};

export default VehicleBookingEdit;
