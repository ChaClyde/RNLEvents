import { useEffect, useState, type FC, type ReactNode } from "react";
import {
  AtSign,
  CircleCheck,
  Clock,
  Image as ImageIcon,
  Info,
  Loader2,
  MapPin,
  Package,
  Phone,
  Plus,
  Save,
  Trash2,
  Upload,
  User as UserIcon,
} from "lucide-react";

import Modal from "../../../components/Modal";
import VenueService from "../../../services/VenueService";
import VenueMaintenanceSection from "./VenueMaintenanceSection";
import type {
  VenueColumns,
  VenueResourceInput,
} from "../../../interfaces/VenueColumns";

interface EditVenueFormModalProps {
  isOpen: boolean;
  venue: VenueColumns | null;
  onClose: () => void;
  onSuccess: () => void;
  onNotify: (message: string, isFailed?: boolean) => void;
}

const defaultOvertimePolicy =
  "Monday to Friday, 8:00 AM to 5:00 PM is regular time. Saturday, Sunday, time before 8:00 AM, and time from 5:00 PM onward are overtime.";

type OvertimeResourceRate = {
  resource_name: string;
  overtime_rate: string;
};

type KeptCharge = {
  charge_name: string;
  charge_type: "facility" | "equipment" | "service";
  amount: string;
  unit: "per_hour" | "per_day" | "per_booking";
  is_active: boolean;
  venue_resource_id: number | null;
};

const emptyResource = (): VenueResourceInput => ({
  resource_name: "",
  total_quantity: null,
  availability_type: "available",
  condition: "good",
  coordination_office: "",
  notes: "",
});

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Palette shared with the Add User / Add Venue modals
const GRADIENT = "linear-gradient(90deg, var(--hero-from) 0%, var(--hero-to) 100%)";

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-bold text-[#112138] shadow-sm transition hover:bg-[#E5A500] disabled:cursor-not-allowed disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-2 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF] disabled:opacity-50";

const EditVenueFormModal = ({
  isOpen,
  venue,
  onClose,
  onSuccess,
  onNotify,
}: EditVenueFormModalProps) => {
  const [loading, setLoading] = useState(false);

  const [venueName, setVenueName] = useState("");
  const [description, setDescription] = useState("");
  const [capacity, setCapacity] = useState("");
  const [location, setLocation] = useState("");

  const [personInCharge, setPersonInCharge] = useState("");
  const [picContactNumber, setPicContactNumber] = useState("");
  const [picEmail, setPicEmail] = useState("");

  const [facilities, setFacilities] = useState("");
  const [status, setStatus] = useState<"available" | "unavailable">(
    "available",
  );
  const [resources, setResources] = useState<VenueResourceInput[]>([]);
  const [pricingBasis, setPricingBasis] = useState<"hourly" | "daily">(
    "hourly",
  );
  const [baseAmount, setBaseAmount] = useState("");
  const [overtimeRate, setOvertimeRate] = useState("");
  const [overtimePolicy, setOvertimePolicy] = useState(defaultOvertimePolicy);
  const [overtimeResources, setOvertimeResources] = useState<
    OvertimeResourceRate[]
  >([]);
  const [rateEffectiveFrom, setRateEffectiveFrom] = useState("");
  const [rateId, setRateId] = useState<number | null>(null);
  const [includedHours, setIncludedHours] = useState<string | null>(null);
  const [loadedEffectiveFrom, setLoadedEffectiveFrom] = useState("");
  const [keptCharges, setKeptCharges] = useState<KeptCharge[]>([]);

  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!venue || !isOpen) return;

    setVenueName(venue.venue);
    setDescription(venue.description ?? "");
    setCapacity(String(venue.capacity));
    setLocation(venue.location);

    setPersonInCharge(venue.person_in_charge ?? "");
    setPicContactNumber(venue.pic_contact_number ?? "");
    setPicEmail(venue.pic_email ?? "");

    setFacilities((venue.facilities ?? []).join(", "));
    setStatus(venue.status);
    setResources(
      (venue.resources ?? []).map((resource) => ({
        resource_id: resource.resource_id,
        resource_name: resource.resource_name,
        total_quantity: resource.total_quantity,
        availability_type: resource.availability_type,
        condition: resource.condition,
        coordination_office: resource.coordination_office ?? "",
        notes: resource.notes ?? "",
      })),
    );
    setPricingBasis("hourly");
    setBaseAmount("");
    setOvertimeRate("");
    setOvertimePolicy(defaultOvertimePolicy);
    setOvertimeResources([]);
    setRateEffectiveFrom(new Date().toISOString().slice(0, 10));
    setRateId(null);
    setIncludedHours(null);
    setLoadedEffectiveFrom("");
    setKeptCharges([]);

    VenueService.loadRates(venue.venue_id)
      .then((response) => {
        const rates = (response.data.data ?? []) as Array<{
          venue_rate_id: number;
          pricing_basis: "hourly" | "daily";
          hourly_rate: string | null;
          daily_rate: string | null;
          overtime_rate: string | null;
          overtime_policy: string | null;
          included_hours: string | null;
          effective_from: string;
          effective_to: string | null;
          is_active: boolean;
          charges?: Array<{
            charge_name: string;
            charge_type: "facility" | "equipment" | "service";
            amount: string;
            unit: string;
            is_active: boolean;
            venue_resource_id: number | null;
          }>;
        }>;
        const today = new Date().toISOString().slice(0, 10);
        const active =
          rates
            .filter(
              (rate) =>
                rate.is_active &&
                rate.effective_from <= today &&
                (!rate.effective_to || rate.effective_to >= today),
            )
            .sort((left, right) =>
              right.effective_from.localeCompare(left.effective_from),
            )[0] ??
          rates.sort((left, right) =>
            right.effective_from.localeCompare(left.effective_from),
          )[0];

        if (!active) return;

        setRateId(active.venue_rate_id);
        setLoadedEffectiveFrom(active.effective_from);
        setRateEffectiveFrom(active.effective_from);
        setPricingBasis(active.pricing_basis);
        setBaseAmount(
          active.pricing_basis === "hourly"
            ? (active.hourly_rate ?? "")
            : (active.daily_rate ?? ""),
        );
        setOvertimeRate(active.overtime_rate ?? "");
        setOvertimePolicy(active.overtime_policy || defaultOvertimePolicy);
        setIncludedHours(active.included_hours);
        setOvertimeResources(
          (active.charges ?? [])
            .filter((charge) => charge.unit === "per_overtime_hour")
            .map((charge) => ({
              resource_name: charge.charge_name,
              overtime_rate: String(charge.amount ?? ""),
            })),
        );
        setKeptCharges(
          (active.charges ?? [])
            .filter((charge) => charge.unit !== "per_overtime_hour")
            .map((charge) => ({
              charge_name: charge.charge_name,
              charge_type: charge.charge_type,
              amount: String(charge.amount ?? ""),
              unit: charge.unit as KeptCharge["unit"],
              is_active: charge.is_active,
              venue_resource_id: charge.venue_resource_id,
            })),
        );
      })
      .catch(() => undefined);

    setImage(null);
    setImagePreview(
      venue.venue_image
        ? `${VenueService.getVenueImage(venue.venue_id)}?v=${venue.updated_at}`
        : null,
    );

    setRemoveImage(false);
    setErrors({});
  }, [venue, isOpen]);

  useEffect(() => {
    return () => {
      if (imagePreview?.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const clearImageError = () => {
    setErrors((previous) => {
      const { venue_image: _removed, ...rest } = previous;
      return rest;
    });
  };

  const handleImageChange = (file: File | null) => {
    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setImage(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
    setRemoveImage(false);
    clearImageError();
  };

  const handleImageInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;

    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrors((previous) => ({
        ...previous,
        venue_image: "Please upload a JPG, PNG, or WEBP image.",
      }));
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setErrors((previous) => ({
        ...previous,
        venue_image: "Venue image must not exceed 5MB.",
      }));
      event.target.value = "";
      return;
    }

    handleImageChange(file);
    event.target.value = "";
  };

  const handleRemoveImage = () => {
    if (imagePreview?.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }

    setImage(null);
    setImagePreview(null);
    setRemoveImage(true);
  };

  const updateResource = (
    index: number,
    field: keyof VenueResourceInput,
    value: string,
  ) => {
    setResources((previous) =>
      previous.map((resource, i) =>
        i === index ? { ...resource, [field]: value } : resource,
      ),
    );
  };

  const addOvertimeResource = () => {
    setOvertimeResources((previous) => [
      ...previous,
      { resource_name: "", overtime_rate: "" },
    ]);
  };

  const updateOvertimeResource = (
    index: number,
    field: keyof OvertimeResourceRate,
    value: string,
  ) => {
    setOvertimeResources((previous) =>
      previous.map((resource, i) =>
        i === index ? { ...resource, [field]: value } : resource,
      ),
    );
  };

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!venue) return;

    setErrors({});

    const clientErrors: Record<string, string> = {};

    if (!venueName.trim()) {
      clientErrors.venue = "Venue name is required.";
    }

    if (!capacity || Number(capacity) < 1) {
      clientErrors.capacity = "Enter a valid capacity.";
    }

    if (!location.trim()) {
      clientErrors.location = "Location is required.";
    }

    if (baseAmount !== "" && Number(baseAmount) < 0) {
      clientErrors["rate.base_amount"] = "Enter a base rental of zero or more.";
    }

    if (overtimeRate !== "" && Number(overtimeRate) < 0) {
      clientErrors["rate.overtime_rate"] =
        "Enter an overtime rate of zero or more.";
    }

    if (
      baseAmount === "" &&
      (overtimeRate !== "" || overtimeResources.length > 0)
    ) {
      clientErrors["rate.base_amount"] =
        "Enter the base rental with the overtime rate.";
    }

    overtimeResources.forEach((resource, index) => {
      if (!resource.resource_name.trim()) {
        clientErrors[`rate.resources.${index}.resource_name`] =
          "Resource name is required.";
      }
      if (resource.overtime_rate === "" || Number(resource.overtime_rate) < 0) {
        clientErrors[`rate.resources.${index}.overtime_rate`] =
          "Enter an overtime rate of zero or more.";
      }
    });

    resources.forEach((resource, index) => {
      if (!resource.resource_name.trim()) {
        clientErrors[`resources.${index}.resource_name`] =
          "Resource name is required.";
      }
    });

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    const formData = new FormData();

    formData.append("venue", venueName.trim());
    formData.append("description", description);
    formData.append("capacity", capacity);
    formData.append("location", location.trim());
    formData.append("person_in_charge", personInCharge.trim());
    formData.append("pic_contact_number", picContactNumber.trim());
    formData.append("pic_email", picEmail.trim());
    formData.append("status", status);

    const facilityList = facilities
      .split(",")
      .map((f) => f.trim())
      .filter(Boolean);

    if (facilityList.length > 0) {
      facilityList.forEach((f) => formData.append("facilities[]", f));
    } else {
      // needed so clearing all facilities actually saves (empty string -> null)
      formData.append("facilities", "");
    }

    if (image) {
      formData.append("venue_image", image);
    }

    if (removeImage) {
      formData.append("remove_image", "1");
    }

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
        resource.total_quantity === null || resource.total_quantity === undefined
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

    try {
      setLoading(true);

      const response = await VenueService.updateVenue(venue.venue_id, formData);

      if (response.status === 200 && baseAmount !== "") {
        const charges = [
          ...keptCharges.map((charge) => ({
            charge_name: charge.charge_name,
            charge_type: charge.charge_type,
            amount: charge.amount,
            unit: charge.unit,
            is_active: charge.is_active,
            venue_resource_id: charge.venue_resource_id,
          })),
          ...overtimeResources.map((resource) => ({
            charge_name: resource.resource_name.trim(),
            charge_type: "equipment" as const,
            amount: resource.overtime_rate,
            unit: "per_overtime_hour" as const,
            is_active: true,
            venue_resource_id: null,
          })),
        ];
        const ratePayload = {
          pricing_basis: pricingBasis,
          hourly_rate: pricingBasis === "hourly" ? baseAmount : null,
          daily_rate: pricingBasis === "daily" ? baseAmount : null,
          overtime_rate: overtimeRate === "" ? 0 : overtimeRate,
          overtime_policy: overtimePolicy.trim(),
          included_hours: includedHours,
          effective_from: rateEffectiveFrom,
          is_active: true,
          charges,
        };

        if (rateId && rateEffectiveFrom === loadedEffectiveFrom) {
          await VenueService.updateRate(venue.venue_id, rateId, ratePayload);
        } else {
          await VenueService.storeRate(venue.venue_id, ratePayload);
        }
      }

      if (response.status === 200) {
        onClose();
        onSuccess();
        onNotify("Venue updated successfully!");
      }
    } catch (error: any) {
      if (error.response?.status === 422) {
        const validationErrors = error.response.data.errors ?? {};
        const formattedErrors: Record<string, string> = {};

        Object.entries(validationErrors).forEach(([key, value]) => {
          formattedErrors[key] = Array.isArray(value)
            ? String(value[0])
            : String(value);
        });

        setErrors(formattedErrors);
      } else {
        onNotify(
          error.response?.data?.message ??
            "Something went wrong while updating the venue.",
          true,
        );
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !venue) return null;

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} showCloseButton>
      <form
        onSubmit={handleSubmit}
        className="max-h-[85vh] space-y-6 overflow-y-auto pr-1"
      >
        {/* Hero Header */}
        <div
          className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
          style={{ backgroundImage: GRADIENT }}
        >
          <div className="relative flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <MapPin className="h-6 w-6 text-[#FFB800]" />
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                FilSched
              </p>

              <h1 className="text-2xl font-bold">Edit Venue</h1>

              <p className="mt-1 text-sm text-white/80">
                Update venue information, overtime rates, resources, and the
                person in charge.
              </p>
            </div>
          </div>
        </div>

        {/* Validation summary */}
        {hasErrors && (
          <div
            role="alert"
            className="rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]"
          >
            Please fix the highlighted fields below and try again.
          </div>
        )}

        {/* Venue Image (large) */}
        <div className={CARD}>
          <SectionTitle
            icon={<ImageIcon size={18} className="text-[#2E5A99]" />}
            title="Venue Image"
          />

          {imagePreview ? (
            <div className="relative h-72 w-full overflow-hidden rounded-2xl border-4 border-[#2E5A99] shadow-lg shadow-[#2E5A99]/20 sm:h-96">
              <img
                src={imagePreview}
                alt={venueName}
                className="h-full w-full object-cover"
              />

              <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-end gap-2 bg-gradient-to-t from-black/60 to-transparent p-4">
                <label className={`${BTN_SECONDARY} cursor-pointer`}>
                  <Upload size={16} />
                  Change Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageInput}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className={BTN_DANGER}
                >
                  <Trash2 size={15} />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <label className="flex h-72 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C9D6EE] bg-[#F5F8FF] p-6 text-center transition hover:border-[#2E5A99] hover:bg-[#E3EBFF] sm:h-96">
              <div className="mb-4 rounded-full bg-white p-5 shadow-md shadow-[#2E5A99]/15">
                <Upload size={40} className="text-[#2E5A99]" />
              </div>

              <span className="text-lg font-bold text-[#112138]">
                Click to upload venue image
              </span>

              <span className="mt-1 text-sm text-[#5B6678]">
                JPG, PNG, or WEBP. Maximum file size: 5MB.
              </span>

              <span className="mt-1 text-xs text-[#8A97B8]">
                A wide, landscape photo works best.
              </span>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageInput}
                className="hidden"
              />
            </label>
          )}

          {removeImage && (
            <p className="mt-3 text-xs text-[#B91C1C]">
              The current image will be removed when you save.
            </p>
          )}

          <FieldError message={errors.venue_image} />
        </div>

        {/* Basic Information */}
        <div className={CARD}>
          <SectionTitle
            icon={<Info size={18} className="text-[#2E5A99]" />}
            title="Basic Information"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="venue" className={LABEL}>
                Venue Name <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="venue"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                maxLength={100}
                className={INPUT}
              />
              <FieldError message={errors.venue} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="description" className={LABEL}>
                Description
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Enter venue description..."
                className={INPUT}
              />
              <FieldError message={errors.description} />
            </div>

            <div>
              <label htmlFor="capacity" className={LABEL}>
                Capacity <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="capacity"
                type="number"
                min="1"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className={INPUT}
              />
              <FieldError message={errors.capacity} />
            </div>

            <div>
              <label htmlFor="location" className={LABEL}>
                Location <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={150}
                className={INPUT}
              />
              <FieldError message={errors.location} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="facilities" className={LABEL}>
                Facilities
              </label>
              <input
                id="facilities"
                value={facilities}
                onChange={(e) => setFacilities(e.target.value)}
                placeholder="Projector, Air Conditioning, Sound System"
                className={INPUT}
              />
              <p className="mt-1.5 text-xs text-[#8A97B8]">
                Separate each facility using a comma.
              </p>
              <FieldError message={errors.facilities} />
            </div>

            <div>
              <label htmlFor="status" className={LABEL}>
                Venue Status
              </label>
              <select
                id="status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "available" | "unavailable")
                }
                className={INPUT}
              >
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
              </select>
              <FieldError message={errors.status} />
            </div>
          </div>
        </div>

        {/* Person in Charge */}
        <div className={CARD}>
          <SectionTitle
            icon={<UserIcon size={18} className="text-[#2E5A99]" />}
            title="Person in Charge"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="person_in_charge" className={LABEL}>
                Full Name
              </label>
              <input
                id="person_in_charge"
                type="text"
                value={personInCharge}
                onChange={(e) => setPersonInCharge(e.target.value)}
                placeholder="Enter the name of the person in charge"
                maxLength={150}
                className={INPUT}
              />
              <FieldError message={errors.person_in_charge} />
            </div>

            <div>
              <label htmlFor="pic_contact_number" className={LABEL}>
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={14} className="text-[#2E5A99]" />
                  Contact Number
                </span>
              </label>
              <input
                id="pic_contact_number"
                type="tel"
                value={picContactNumber}
                onChange={(e) => setPicContactNumber(e.target.value)}
                placeholder="e.g. 09123456789"
                maxLength={30}
                className={INPUT}
              />
              <FieldError message={errors.pic_contact_number} />
            </div>

            <div>
              <label htmlFor="pic_email" className={LABEL}>
                <span className="inline-flex items-center gap-1.5">
                  <AtSign size={14} className="text-[#2E5A99]" />
                  Email Address
                </span>
              </label>
              <input
                id="pic_email"
                type="email"
                value={picEmail}
                onChange={(e) => setPicEmail(e.target.value)}
                placeholder="e.g. person@filamer.edu.ph"
                maxLength={255}
                className={INPUT}
              />
              <FieldError message={errors.pic_email} />
            </div>
          </div>
        </div>

        {/* Overtime Rates */}
        <div className={CARD}>
          <SectionTitle
            icon={<Clock size={18} className="text-[#2E5A99]" />}
            title="Overtime Rates"
          />

          <p className="mb-4 text-sm text-[#5B6678]">
            Monday to Friday, 8:00 AM to 5:00 PM is regular time. Saturday,
            Sunday, time before 8:00 AM, and time from 5:00 PM onward are
            overtime.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL}>Regular time</label>
              <input
                value="Monday–Friday, 8:00 AM – 5:00 PM"
                readOnly
                className={`${INPUT} bg-[#F5F8FF]`}
              />
            </div>

            <div>
              <label htmlFor="pricing_basis" className={LABEL}>
                Billing basis
              </label>
              <select
                id="pricing_basis"
                value={pricingBasis}
                onChange={(e) =>
                  setPricingBasis(e.target.value as "hourly" | "daily")
                }
                className={INPUT}
              >
                <option value="hourly">Hourly rental</option>
                <option value="daily">Daily rental</option>
              </select>
            </div>

            <div>
              <label htmlFor="base_amount" className={LABEL}>
                {pricingBasis === "hourly"
                  ? "Base rental per hour"
                  : "Base rental per day"}
              </label>
              <input
                id="base_amount"
                type="number"
                min="0"
                step="0.01"
                value={baseAmount}
                onChange={(e) => setBaseAmount(e.target.value)}
                className={INPUT}
              />
              <FieldError message={errors["rate.base_amount"]} />
            </div>

            <div>
              <label htmlFor="overtime_rate" className={LABEL}>
                Overtime rate per hour
              </label>
              <input
                id="overtime_rate"
                type="number"
                min="0"
                step="0.01"
                value={overtimeRate}
                onChange={(e) => setOvertimeRate(e.target.value)}
                className={INPUT}
              />
              <FieldError message={errors["rate.overtime_rate"]} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="rate_effective_from" className={LABEL}>
                Effective date
              </label>
              <input
                id="rate_effective_from"
                type="date"
                value={rateEffectiveFrom}
                onChange={(e) => setRateEffectiveFrom(e.target.value)}
                className={INPUT}
              />
              <FieldError message={errors.effective_from} />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="overtime_policy" className={LABEL}>
                Overtime note / policy
              </label>
              <textarea
                id="overtime_policy"
                value={overtimePolicy}
                onChange={(e) => setOvertimePolicy(e.target.value)}
                rows={3}
                className={INPUT}
              />
            </div>
          </div>

          {/* Resource overtime rates */}
          <div className="mt-5 border-t border-[#E5E8EF] pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[#112138]">
                Resource overtime rates
              </p>

              <button
                type="button"
                onClick={addOvertimeResource}
                className={BTN_SECONDARY}
              >
                <Plus size={16} />
                Add
              </button>
            </div>

            {overtimeResources.length === 0 && (
              <p className="text-sm text-[#5B6678]">
                No overtime resource rates yet. Use Add to charge a resource for
                each overtime hour.
              </p>
            )}

            <div className="space-y-3">
              {overtimeResources.map((resource, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 gap-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4 sm:grid-cols-[1fr_1fr_auto]"
                >
                  <div>
                    <label className={LABEL}>Resource name</label>
                    <input
                      value={resource.resource_name}
                      onChange={(e) =>
                        updateOvertimeResource(
                          index,
                          "resource_name",
                          e.target.value,
                        )
                      }
                      className={INPUT}
                    />
                    <FieldError
                      message={errors[`rate.resources.${index}.resource_name`]}
                    />
                  </div>

                  <div>
                    <label className={LABEL}>Rate per overtime hour</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={resource.overtime_rate}
                      onChange={(e) =>
                        updateOvertimeResource(
                          index,
                          "overtime_rate",
                          e.target.value,
                        )
                      }
                      className={INPUT}
                    />
                    <FieldError
                      message={errors[`rate.resources.${index}.overtime_rate`]}
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() =>
                        setOvertimeResources((previous) =>
                          previous.filter((_, i) => i !== index),
                        )
                      }
                      className={BTN_DANGER}
                    >
                      <Trash2 size={14} />
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Venue Resources */}
        <div className={CARD}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Package size={18} className="text-[#2E5A99]" />
              <h3 className="font-semibold text-[#112138]">
                Venue Resources &amp; Inventory
              </h3>
            </div>

            <button
              type="button"
              onClick={() =>
                setResources((previous) => [...previous, emptyResource()])
              }
              className={BTN_SECONDARY}
            >
              <Plus size={16} />
              Add Resource
            </button>
          </div>

          <p className="mb-4 text-sm text-[#5B6678]">
            Record equipment and supplies available at this venue.
          </p>

          {resources.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#C9D6EE] bg-[#F5F8FF] p-6 text-center text-sm text-[#5B6678]">
              No resources added yet. Click &quot;Add Resource&quot; to get
              started.
            </div>
          )}

          <div className="space-y-4">
            {resources.map((resource, index) => (
              <div
                key={resource.resource_id ?? `new-${index}`}
                className="space-y-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#2E5A99]">
                    <CircleCheck size={15} />
                    Resource #{index + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setResources((previous) =>
                        previous.filter((_, i) => i !== index),
                      )
                    }
                    className={BTN_DANGER}
                  >
                    <Trash2 size={14} />
                    Remove
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL}>
                      Resource Name <span className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      value={resource.resource_name}
                      onChange={(e) =>
                        updateResource(index, "resource_name", e.target.value)
                      }
                      className={INPUT}
                    />
                    <FieldError
                      message={errors[`resources.${index}.resource_name`]}
                    />
                  </div>

                  <div>
                    <label className={LABEL}>Quantity</label>
                    <input
                      type="number"
                      min="0"
                      value={resource.total_quantity ?? ""}
                      onChange={(e) =>
                        setResources((previous) =>
                          previous.map((item, i) =>
                            i === index
                              ? {
                                  ...item,
                                  total_quantity:
                                    e.target.value === ""
                                      ? null
                                      : Number(e.target.value),
                                }
                              : item,
                          ),
                        )
                      }
                      className={INPUT}
                    />
                  </div>

                  <div>
                    <label className={LABEL}>Availability</label>
                    <select
                      value={resource.availability_type}
                      onChange={(e) =>
                        updateResource(
                          index,
                          "availability_type",
                          e.target.value,
                        )
                      }
                      className={INPUT}
                    >
                      <option value="available">Available</option>
                      <option value="consult_required">Consult required</option>
                      <option value="borrowed">Borrowed</option>
                    </select>
                  </div>

                  <div>
                    <label className={LABEL}>Condition</label>
                    <select
                      value={resource.condition}
                      onChange={(e) =>
                        updateResource(index, "condition", e.target.value)
                      }
                      className={INPUT}
                    >
                      <option value="good">Good</option>
                      <option value="fair">Fair</option>
                      <option value="damaged">Damaged</option>
                      <option value="not_applicable">Not applicable</option>
                    </select>
                  </div>

                  <div>
                    <label className={LABEL}>Coordination office</label>
                    <input
                      value={resource.coordination_office ?? ""}
                      onChange={(e) =>
                        updateResource(
                          index,
                          "coordination_office",
                          e.target.value,
                        )
                      }
                      className={INPUT}
                    />
                  </div>

                  <div>
                    <label className={LABEL}>Notes</label>
                    <input
                      value={resource.notes ?? ""}
                      onChange={(e) =>
                        updateResource(index, "notes", e.target.value)
                      }
                      className={INPUT}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Scheduled Maintenance (existing component) */}
        <div className={CARD}>
          <VenueMaintenanceSection
            venueId={venue.venue_id}
            onChanged={onSuccess}
          />
        </div>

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

          <button type="submit" disabled={loading} className={BTN_PRIMARY}>
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Updating Venue...
              </>
            ) : (
              <>
                <Save size={17} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// Card heading with an icon, same pattern as the Add User modal.
const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

// Inline validation message
const FieldError: FC<{ message?: string }> = ({ message }) =>
  message ? <p className="mt-1 text-xs text-[#B91C1C]">{message}</p> : null;

export default EditVenueFormModal;