import type { EventBookingFormData } from "../../../interfaces/EventBookingColumns";
import type { EventBookingAttachmentDraft } from "./EventBookingForm";
import type { VenueColumns } from "../../../interfaces/VenueColumns";
import type { OfficeColumns } from "../../../interfaces/OfficeColumns";

import EventBookingForm from "./EventBookingForm";

interface EventBookingAddProps {
  venues: VenueColumns[];
  offices: OfficeColumns[];
  onClose: () => void;
  // Must throw on failure so the form can show the server errors
  onSubmit: (
    data: EventBookingFormData,
    attachment: EventBookingAttachmentDraft,
  ) => Promise<void>;
  isSubmitting?: boolean;
  uploadProgress?: number | null;
  emergency?: boolean;
}

const EventBookingAdd = ({
  venues,
  offices,
  onClose,
  onSubmit,
  isSubmitting = false,
  uploadProgress = null,
  emergency = false,
}: EventBookingAddProps) => {
  return (
    <EventBookingForm
      title={emergency ? "Emergency Event Booking" : "Create Event Booking"}
      subtitle={
        emergency
          ? "File an emergency venue booking. It starts with Event Admin."
          : "Choose a venue, then fill out the details to submit an event booking request."
      }
      notice={{
        title: emergency ? "Emergency booking" : "Booking Request Notice",
        text: emergency
          ? "This request skips Office Head, Dean, and Adviser. It goes to Event Admin, then Budget Approvals, Financial Approval, and Super Admin."
          : "Submitting this form does not automatically confirm your reservation. Your request will undergo the university's approval process.",
      }}
      submitLabel="Submit Booking"
      submittingLabel="Submitting..."
      venues={venues}
      offices={offices}
      emergency={emergency}
      onClose={onClose}
      onSubmit={onSubmit}
      isSubmitting={isSubmitting}
      uploadProgress={uploadProgress}
    />
  );
};

export default EventBookingAdd;
