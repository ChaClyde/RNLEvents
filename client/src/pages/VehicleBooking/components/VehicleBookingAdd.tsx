import React, { useEffect, useState } from "react";
import { toast } from "sonner";

import VehicleBookingForm from "./VehicleBookingForm";

import type {
  VehicleBookingDriver,
  VehicleBookingFormData,
  VehicleBookingOffice,
  VehicleBookingVehicle,
} from "../../../interfaces/VehicleBookingColumns";

import VehicleBookingService from "../../../services/VehicleBookingService";

import {
  getApiErrorMessage,
  getApiValidationErrors,
  type VehicleBookingFieldErrors,
} from "../../../interfaces/VehicleBookingHelpers";

interface VehicleBookingAddProps {
  isOpen: boolean;
  offices?: VehicleBookingOffice[];
  vehicles?: VehicleBookingVehicle[];
  drivers?: VehicleBookingDriver[];
  onClose: () => void;
  onSuccess: () => void;
  emergency?: boolean;
}

const VehicleBookingAdd: React.FC<VehicleBookingAddProps> = ({
  isOpen,
  offices = [],
  vehicles = [],
  drivers = [],
  onClose,
  onSuccess,
  emergency = false,
}) => {
  const [loading, setLoading] = useState(false);
  const [serverErrors, setServerErrors] = useState<VehicleBookingFieldErrors>(
    {},
  );

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (
    data: VehicleBookingFormData,
    letter: File | null,
  ) => {
    try {
      if (!letter) {
        toast.error("Attach the letter of request before submitting.");
        return;
      }

      setLoading(true);
      setServerErrors({});

      const response = await VehicleBookingService.create(
        emergency ? { ...data, emergency_bypass: true } : data,
      );
      await VehicleBookingService.uploadLetter(
        response.data.vehicle_booking_id,
        letter,
      );

      toast.success(
        emergency
          ? "Emergency booking saved. It is now with Admin Approvals."
          : response.message || "Vehicle booking submitted successfully.",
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
      title={emergency ? "Emergency Vehicle Booking" : "Add Vehicle Booking"}
      subtitle={
        emergency
          ? "File an emergency vehicle booking. It starts with Admin Approvals."
          : "Complete the form below to submit a vehicle booking request."
      }
      notice={{
        title: emergency ? "Emergency booking" : "Booking Request Notice",
        text: emergency
          ? "This request skips the Unit Head and Vehicle Admin. It goes to Admin Approvals, then OIC, Accounting/Budgeting Office, and Super Admin."
          : "Submitting this form does not automatically confirm your reservation. Your request will undergo the university's approval process.",
      }}
      offices={offices}
      vehicles={vehicles}
      drivers={drivers}
      serverErrors={serverErrors}
      loading={loading}
      submitLabel="Submit Booking Request"
      submittingLabel="Submitting..."
      requireLetter
      emergency={emergency}
      onSubmit={handleSubmit}
      onCancel={onClose}
    />
  );
};

export default VehicleBookingAdd;