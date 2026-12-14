import { useEffect, useState } from "react";
import { AlertCircle, Loader2, MapPin, Package, Save } from "lucide-react";

import Modal from "../../../components/Modal";
import type { VenueColumns } from "../../../interfaces/VenueColumns";
import VenueService from "../../../services/VenueService";

import ToastMessage from "../../../components/ToastMessage/ToastMessage";
import { useToastMessage } from "../../../hooks/useToastMessage";

import VenueResourcesForm, {
  type VenueResourceInput,
} from "./VenueResourcesForm";

interface VenueResourcesModalProps {
  isOpen: boolean;
  venues: VenueColumns[];
  onClose: () => void;
  onSuccess: () => void;
}

interface ApiError {
  response?: {
    status?: number;
    data?: {
      message?: string;
      errors?: Record<string, string[]>;
    };
  };
}

const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const VenueResourcesModal = ({
  isOpen,
  venues,
  onClose,
  onSuccess,
}: VenueResourcesModalProps) => {
  const [selectedVenueId, setSelectedVenueId] = useState("");
  const [resources, setResources] = useState<VenueResourceInput[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isFailed, setIsFailed] = useState(false);

  const { message, isVisible, showToastMessage, closeToastMessage } =
    useToastMessage("", false);

  useEffect(() => {
    if (!isOpen) return;

    setSelectedVenueId("");
    setResources([]);
    setLoading(false);
    setErrorMessage("");
    setFieldErrors({});
    setIsFailed(false);
  }, [isOpen]);

  const selectedVenue = venues.find(
    (venue) => String(venue.venue_id) === selectedVenueId,
  );

  const handleVenueChange = (venueId: string) => {
    setSelectedVenueId(venueId);
    setErrorMessage("");
    setFieldErrors({});

    const venue = venues.find((item) => String(item.venue_id) === venueId);

    setResources(
      (venue?.resources ?? []).map((resource) => ({
        resource_id: resource.resource_id,
        resource_name: resource.resource_name,
        total_quantity: resource.total_quantity,
        availability_type: resource.availability_type,
        condition: resource.condition,
        coordination_office: resource.coordination_office,
        notes: resource.notes,
      })),
    );
  };

  const handleSave = async () => {
    if (!selectedVenue) {
      setErrorMessage("Please select a venue first.");
      return;
    }

    const hasEmptyResource = resources.some(
      (resource) => !resource.resource_name.trim(),
    );

    if (hasEmptyResource) {
      setErrorMessage("Please provide a name for every resource.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setFieldErrors({});
    closeToastMessage();

    try {
      const formData = new FormData();

      resources.forEach((resource, index) => {
        if (resource.resource_id) {
          formData.append(
            `resources[${index}][resource_id]`,
            String(resource.resource_id),
          );
        }

        formData.append(
          `resources[${index}][resource_name]`,
          resource.resource_name.trim(),
        );

        formData.append(
          `resources[${index}][total_quantity]`,
          resource.total_quantity == null
            ? ""
            : String(resource.total_quantity),
        );

        formData.append(
          `resources[${index}][availability_type]`,
          resource.availability_type,
        );

        formData.append(`resources[${index}][condition]`, resource.condition);

        formData.append(
          `resources[${index}][coordination_office]`,
          resource.coordination_office ?? "",
        );

        formData.append(`resources[${index}][notes]`, resource.notes ?? "");
      });

      await VenueService.updateVenue(selectedVenue.venue_id, formData);

      setIsFailed(false);
      showToastMessage("Venue resources updated successfully!");

      onSuccess();
      onClose();
    } catch (error) {
      const apiError = error as ApiError;

      const failureMessage =
        apiError.response?.data?.message ??
        "Failed to save venue resources. Please try again.";

      setErrorMessage(failureMessage);
      setIsFailed(true);

      showToastMessage(failureMessage);

      if (apiError.response?.status === 422) {
        setFieldErrors(apiError.response.data?.errors ?? {});
      }

      console.error("Failed to save venue resources:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  const validationMessages = Object.values(fieldErrors).flat();

  return (
    <>
      <ToastMessage
        message={message}
        isFailed={isFailed}
        isVisible={isVisible}
        onClose={closeToastMessage}
      />

      {isOpen && (
        <Modal isOpen={isOpen} onClose={handleClose} showCloseButton>
          <div className="max-h-[85vh] space-y-6 overflow-y-auto pr-1">
            {/* Hero Header */}
            <div
              className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
              style={{ backgroundImage: GRADIENT }}
            >
              <div className="relative flex items-center gap-4">
                <div className="rounded-2xl bg-white/15 p-3">
                  <Package className="h-6 w-6 text-[#FFB800]" />
                </div>

                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                    FilSched
                  </p>
                  <h1 className="text-2xl font-bold">Venue Resources</h1>
                  <p className="mt-1 text-sm text-white/80">
                    Select a venue and manage its inventory.
                  </p>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4 text-sm text-[#B91C1C]"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />

                <div>
                  <p className="font-semibold">{errorMessage}</p>

                  {validationMessages.length > 0 && (
                    <ul className="mt-2 list-inside list-disc space-y-1">
                      {validationMessages.map((item, index) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* Select Venue */}
            <div className={CARD}>
              <label htmlFor="resource_venue" className={LABEL}>
                Select Venue
              </label>

              <select
                id="resource_venue"
                value={selectedVenueId}
                onChange={(e) => handleVenueChange(e.target.value)}
                disabled={loading}
                className={INPUT}
              >
                <option value="">-- Select Venue --</option>

                {venues
                  .filter((venue) => !venue.is_deleted)
                  .map((venue) => (
                    <option key={venue.venue_id} value={venue.venue_id}>
                      {venue.venue}
                    </option>
                  ))}
              </select>

              {selectedVenue && (
                <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#F5F8FF] p-4">
                  <div className="rounded-xl bg-[#E3EBFF] p-2.5 text-[#2E5A99]">
                    <MapPin size={20} />
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#8A97B8]">
                      Managing resources for
                    </p>
                    <h3 className="font-semibold text-[#112138]">
                      {selectedVenue.venue}
                    </h3>
                    <p className="text-xs text-[#5B6678]">
                      {resources.length}{" "}
                      {resources.length === 1 ? "resource" : "resources"}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Resource Form */}
            {selectedVenue && (
              <VenueResourcesForm
                resources={resources}
                onChange={(updatedResources) => {
                  setResources(updatedResources);
                  setErrorMessage("");
                  setFieldErrors({});
                }}
              />
            )}

            {/* Empty State */}
            {!selectedVenue && (
              <div className="rounded-2xl border border-dashed border-[#C9D6EE] bg-[#F5F8FF] py-12 text-center">
                <Package size={36} className="mx-auto mb-3 text-[#8A97B8]" />

                <p className="text-sm font-semibold text-[#112138]">
                  No venue selected
                </p>

                <p className="mt-1 text-xs text-[#5B6678]">
                  Select a venue to manage its resources.
                </p>
              </div>
            )}

            {/* Footer */}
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
                type="button"
                onClick={handleSave}
                disabled={!selectedVenue || loading}
                className={BTN_PRIMARY}
              >
                {loading ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={17} />
                    Save Resources
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

export default VenueResourcesModal;