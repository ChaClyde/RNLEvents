import { useEffect, useState, type FC, type ReactNode } from "react";
import {
  AlertTriangle,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  Trash2,
  User as UserIcon,
  Users,
} from "lucide-react";

import Modal from "../../../components/Modal";
import VenueService from "../../../services/VenueService";
import type { VenueColumns } from "../../../interfaces/VenueColumns";

interface DeleteVenueFormModalProps {
  isOpen: boolean;
  venue: VenueColumns | null;
  onClose: () => void;
  onSuccess: () => void;
  onNotify: (message: string, isFailed?: boolean) => void;
}

interface RateSummary {
  basis: string;
  base: string;
  overtime: string;
  policy: string;
  resources: { name: string; rate: string }[];
}

const GRADIENT = "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const MUTED = "text-[#5B6678]";
const VALUE = "text-[#112138]";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DELETE =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#991B1B] disabled:cursor-not-allowed disabled:opacity-60";

const DEFAULT_POLICY =
  "Monday to Friday, 8:00 AM to 5:00 PM is regular time. Saturday, Sunday, time before 8:00 AM, and time from 5:00 PM onward are overtime.";

const formatRate = (rate: number | string) =>
  Number(rate || 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  });

const DeleteVenueFormModal = ({
  isOpen,
  venue,
  onClose,
  onSuccess,
  onNotify,
}: DeleteVenueFormModalProps) => {
  const [loading, setLoading] = useState(false);
  const [rateSummary, setRateSummary] = useState<RateSummary | null>(null);

  useEffect(() => {
    if (!isOpen || !venue) {
      setRateSummary(null);
      return;
    }

    VenueService.loadRates(venue.venue_id)
      .then((response) => {
        const rates = (response.data.data ?? []) as Array<{
          pricing_basis: "hourly" | "daily";
          hourly_rate: string | null;
          daily_rate: string | null;
          overtime_rate: string | null;
          overtime_policy: string | null;
          effective_from: string;
          effective_to: string | null;
          is_active: boolean;
          charges?: Array<{ charge_name: string; amount: string; unit: string }>;
        }>;
        const today = new Date().toISOString().slice(0, 10);
        const active = rates
          .filter(
            (rate) =>
              rate.is_active &&
              rate.effective_from <= today &&
              (!rate.effective_to || rate.effective_to >= today),
          )
          .sort((left, right) =>
            right.effective_from.localeCompare(left.effective_from),
          )[0];

        if (!active) {
          setRateSummary(null);
          return;
        }

        setRateSummary({
          basis:
            active.pricing_basis === "hourly" ? "Hourly rental" : "Daily rental",
          base:
            active.pricing_basis === "hourly"
              ? (active.hourly_rate ?? "0.00")
              : (active.daily_rate ?? "0.00"),
          overtime: active.overtime_rate ?? "0.00",
          policy: active.overtime_policy || DEFAULT_POLICY,
          resources: (active.charges ?? [])
            .filter((charge) => charge.unit === "per_overtime_hour")
            .map((charge) => ({
              name: charge.charge_name,
              rate: String(charge.amount ?? "0.00"),
            })),
        });
      })
      .catch(() => setRateSummary(null));
  }, [isOpen, venue]);

  const handleDelete = async () => {
    if (!venue || loading) return;

    try {
      setLoading(true);

      const response = await VenueService.destroyVenue(venue.venue_id);

      if (response.status === 200 || response.status === 204) {
        onClose();
        onSuccess();
        onNotify(
          "Venue moved to Trash Bin. Its resources and overtime rates were removed.",
        );
      }
    } catch (error: any) {
      onNotify(
        error.response?.data?.message ??
          "Something went wrong while deleting the venue.",
        true,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  if (!isOpen || !venue) return null;

  const available = venue.status === "available";
  const resources = venue.resources ?? [];

  return (
    <Modal isOpen={isOpen} onClose={handleClose} showCloseButton>
      <div className="max-h-[85vh] space-y-6 overflow-y-auto pr-1">
        {/* Hero Header */}
        <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(90deg,#B91C1C_0%,#3F0D0D_100%)] p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]">
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3 ring-1 ring-white/25">
              <Trash2 className="h-6 w-6 text-white" />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-white">Delete Venue</h1>
              <p className="mt-1 text-sm text-white/80">
                This venue will be moved to the Trash Bin. Its resources and
                overtime rates are removed with it.
              </p>
            </div>
          </div>
        </div>

        {/* Image */}
        <div className="relative h-56 w-full overflow-hidden rounded-2xl border-4 border-[#2E5A99] shadow-lg shadow-[#2E5A99]/20 sm:h-72">
          {venue.venue_image ? (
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
            className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm ${
              available
                ? "bg-[#DCFCE7] text-[#15803D]"
                : "bg-[#FEE2E2] text-[#B91C1C]"
            }`}
          >
            {available ? "Available" : "Unavailable"}
          </span>
        </div>

        {/* Name */}
        <div className={CARD}>
          <h2 className={`text-xl font-bold ${VALUE}`}>{venue.venue}</h2>

          {venue.description && (
            <p className={`mt-1 text-sm ${MUTED}`}>{venue.description}</p>
          )}
        </div>

        {/* Venue + PIC */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className={CARD}>
            <SectionTitle
              icon={<MapPin size={18} className="text-[#2E5A99]" />}
              title="Venue Information"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Location">{venue.location || "—"}</InfoRow>
              <InfoRow label="Capacity">
                <span className="inline-flex items-center gap-1.5">
                  <Users size={14} className="text-[#2E5A99]" />
                  {venue.capacity.toLocaleString()} persons
                </span>
              </InfoRow>
              <InfoRow label="Resources on record">
                {resources.length} items
              </InfoRow>
            </div>
          </div>

          <div className={CARD}>
            <SectionTitle
              icon={<UserIcon size={18} className="text-[#2E5A99]" />}
              title="Person in Charge"
            />

            <div className="space-y-4 text-sm">
              <InfoRow label="Full Name">
                {venue.person_in_charge || "Not assigned"}
              </InfoRow>
              <InfoRow label="Contact Number">
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={14} className="text-[#2E5A99]" />
                  {venue.pic_contact_number || "—"}
                </span>
              </InfoRow>
              <InfoRow label="Email Address">
                <span className="inline-flex items-center gap-1.5 break-all">
                  <Mail size={14} className="shrink-0 text-[#2E5A99]" />
                  {venue.pic_email || "—"}
                </span>
              </InfoRow>
            </div>
          </div>
        </div>

        {/* Overtime Rates */}
        <div className={CARD}>
          <SectionTitle
            icon={<Clock size={18} className="text-[#2E5A99]" />}
            title="Overtime Rates"
          />

          <div className="space-y-3 text-sm">
            <InfoRow label="Regular time">Monday–Friday, 8:00 AM – 5:00 PM</InfoRow>

            {rateSummary ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoRow label={rateSummary.basis}>
                    {formatRate(rateSummary.base)}
                  </InfoRow>
                  <InfoRow label="Overtime rate per hour">
                    {formatRate(rateSummary.overtime)}
                  </InfoRow>
                </div>

                <p className={MUTED}>{rateSummary.policy}</p>

                {rateSummary.resources.length > 0 && (
                  <ul className="space-y-2">
                    {rateSummary.resources.map((resource) => (
                      <li
                        key={resource.name}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F8FF] px-3 py-2"
                      >
                        <span className={`font-medium ${VALUE}`}>
                          {resource.name}
                        </span>
                        <span className={`text-xs ${MUTED}`}>
                          {formatRate(resource.rate)} per overtime hour
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className={MUTED}>No overtime rate is saved for this venue.</p>
            )}
          </div>
        </div>

        {/* Resources */}
        <div className={CARD}>
          <SectionTitle
            icon={<Package size={18} className="text-[#2E5A99]" />}
            title="Venue Resources"
          />

          {resources.length === 0 ? (
            <p className={`text-sm ${MUTED}`}>No resources are recorded.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {resources.map((resource) => (
                <span
                  key={resource.resource_id}
                  className="rounded-lg bg-[#E3EBFF] px-2.5 py-1 text-xs font-medium text-[#1F4FC0]"
                >
                  {resource.resource_name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Warning */}
        <div className="flex items-start gap-3 rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#B91C1C]" />

          <p className="text-sm text-[#B91C1C]">
            Are you sure you want to delete this venue? It will be moved to the
            Trash Bin, where it can be restored or permanently deleted.
          </p>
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
            type="button"
            onClick={handleDelete}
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
      </div>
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

export default DeleteVenueFormModal;