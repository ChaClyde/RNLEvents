import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { FormMistakeSummary, guideFormMistakes } from "../../../components/FormGuide/formGuide";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Package,
  Save,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";

import type {
  ConflictSuggestion,
  EventBookingColumns,
  EventBookingFeeSnapshot,
  EventBookingFormData,
  EventBookingResourceInput,
  VenueConflict,
} from "../../../interfaces/EventBookingColumns";
import type { VenueColumns } from "../../../interfaces/VenueColumns";
import type { OfficeColumns } from "../../../interfaces/OfficeColumns";
import type { UserColumns } from "../../../interfaces/UserColumns";
import UserService from "../../../services/UserService";
import {
  describeFeeLine,
  formatPeso,
  getToday,
  parseApiError,
  RENTAL_FEE_EXPLAINER,
} from "../../../interfaces/EventBookingHelpers";
import {
  buildInitialSchedule,
  buildOccurrences,
  buildSchedulePayload,
  bookingWindowError,
  gymScheduleError,
  maintenanceBookingError,
  validateSchedule,
  type ScheduleState,
  type TimeRange,
} from "../../../interfaces/EventBookingSchedule";
import EventBookingService from "../../../services/EventBookingService";
import SignatureService from "../../../services/SignatureService";
import { Link } from "react-router-dom";
import { Permission, RoleSlug } from "../../../permissions";
import { usePermissions } from "../../../hooks/usePermissions";
import { useAuth } from "../../../contexts/AuthContext";
import { useBookingLimits } from "../../../hooks/useBookingLimits";
import VenueSelect, {
  VenueDetailsCard,
} from "../../Venue/components/VenueSelect";
import BookingResourcePicker from "./BookingResourcePicker";
import SchedulePicker from "./SchedulePicker";
import ScheduleConflictPanel from "./ScheduleConflictPanel";
import VenueCalendarModal from "./VenueCalendarModal";

const isFcuGym = (name?: string | null) => {
  const normalized = (name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

  return normalized === "fcu gym" || normalized === "gym";
};

const GYM_RESPONSIBILITIES = [
  "Maintain cleanliness.",
  "Protect facilities and equipment.",
  "Negligent damage will be charged to the responsible organization, department, or group.",
];

const ACCEPTED_ATTACHMENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export interface EventBookingAttachmentDraft {
  file: File | null;
  removeExisting: boolean;
}

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

interface EventBookingFormProps {
  title: string;
  subtitle: string;
  subtitleExtra?: string;
  notice: { title: string; text: string };
  submitLabel: string;
  submittingLabel: string;

  venues: VenueColumns[];
  offices: OfficeColumns[];
  emergency?: boolean;

  // Provided when editing
  booking?: EventBookingColumns | null;

  onClose: () => void;
  onView?: () => void;
  // Must throw on failure so this form can show the server errors
  onSubmit: (
    data: EventBookingFormData,
    attachment: EventBookingAttachmentDraft,
  ) => Promise<void>;
  isSubmitting?: boolean;
  uploadProgress?: number | null;
}

// ============================================================
// INITIAL VALUES (schedule is handled by ScheduleState)
// ============================================================

const buildInitialState = (booking?: EventBookingColumns | null) => ({
  venue_id: booking ? String(booking.venue_id) : "",
  purpose: booking?.purpose ?? "",
  description: booking?.description ?? "",

  expected_attendees: booking ? String(booking.expected_attendees ?? 1) : "1",

  requested_by: booking?.requested_by ?? "",
  office_id: booking ? String(booking.office_id) : "",
  email: booking?.email ?? "",
  tel_number: booking?.tel_number ?? "",
});

type FormState = ReturnType<typeof buildInitialState>;

const buildInitialResources = (
  booking?: EventBookingColumns | null,
): EventBookingResourceInput[] =>
  (booking?.resources ?? [])
    .filter((resource) => resource.resource_id !== null)
    .map((resource) => ({
      resource_id: resource.resource_id,
      resource_name: resource.resource_name,
      quantity: resource.quantity,
      notes: resource.notes,
    }));

// Error keys that belong to the schedule section
const isScheduleErrorKey = (key: string) =>
  [
    "schedule",
    "schedule_type",
    "date_start",
    "date_end",
    "weekdays",
    "time_start",
    "time_end",
  ].includes(key) ||
  key.startsWith("dates") ||
  key.startsWith("overrides") ||
  key.startsWith("excluded_dates");

// ============================================================
// STYLES (same palette as the Add Venue modal)
// ============================================================

const GRADIENT =
  "linear-gradient(135deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)";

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

// Yellow notice box (gym schedule, signature reminder, booking notice)
const NOTICE_BOX =
  "rounded-2xl border border-[#F0DC8C] bg-[#FFF1C2] p-4 text-sm text-[#7A5600]";

const ALERT_BOX =
  "rounded-2xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-3 text-sm text-[#B91C1C]";

const FIELD_ORDER = [
  "venue_id",
  "date_start",
  "date_end",
  "time_start",
  "time_end",
  "weekdays",
  "schedule",
  "purpose",
  "expected_attendees",
  "resources",
  "gym_responsibilities_acknowledged",
  "requested_by",
  "office_id",
  "email",
  "tel_number",
  "letter",
  "signature",
  "conflicts",
  "status",
];

const SCROLL_TARGET: Record<string, string> = {
  date_start: "schedule",
  date_end: "schedule",
  time_start: "schedule",
  time_end: "schedule",
  weekdays: "schedule",
  schedule: "schedule",
  conflicts: "schedule",
  gym_responsibilities_acknowledged: "gym_responsibilities_acknowledged",
};

const revealMistakes = (validationErrors: Record<string, string>) => {
  const ranked = FIELD_ORDER.flatMap((key) =>
    validationErrors[key] ? [[key, validationErrors[key]] as const] : [],
  );
  const extras = Object.entries(validationErrors).filter(
    ([key, message]) => message && !FIELD_ORDER.includes(key),
  );
  const entries = [...ranked, ...extras];
  if (entries.length === 0) return;

  const firstField = entries[0][0];
  guideFormMistakes(Object.fromEntries(entries), {
    scrollTo: SCROLL_TARGET[firstField] ?? firstField,
  });
};

// Inline validation message
const ErrorMessage = ({ message }: { message?: string }) => {
  if (!message) return null;

  return (
    <p className="mt-1 flex items-center gap-1 text-xs text-[#B91C1C]">
      <AlertCircle size={13} />
      {message}
    </p>
  );
};

// Card heading with an icon, same pattern as the Add Venue modal
const SectionTitle: FC<{ icon: ReactNode; title: string }> = ({
  icon,
  title,
}) => (
  <div className="mb-4 flex items-center gap-2">
    {icon}
    <h3 className="font-semibold text-[#112138]">{title}</h3>
  </div>
);

// ============================================================
// COMPONENT
// ============================================================

const EventBookingForm = ({
  title,
  subtitle,
  subtitleExtra,
  notice,
  submitLabel,
  submittingLabel,
  venues,
  offices: _offices,
  emergency = false,
  booking = null,
  onClose,
  onView,
  onSubmit,
  isSubmitting = false,
  uploadProgress = null,
}: EventBookingFormProps) => {
  const { user } = useAuth();
  const { can } = usePermissions();
  const chooseOffice =
    emergency && user?.role?.slug === RoleSlug.SUPER_ADMIN;
  const picksRequester = !booking && user?.role?.slug === RoleSlug.SUPER_ADMIN;
  const [requesterDirectory, setRequesterDirectory] = useState<UserColumns[]>([]);
  const [selectedRequesterId, setSelectedRequesterId] = useState("");
  const historyBypass = user?.role?.slug === RoleSlug.SUPER_ADMIN;
  const bookingLimits = useBookingLimits();
  const canDesignateUniversityWide = can(
    Permission.EVENT_BOOKINGS_DESIGNATE_UNIVERSITY_WIDE,
  );
  const [formData, setFormData] = useState<FormState>(() =>
    buildInitialState(booking),
  );
  const [schedule, setSchedule] = useState<ScheduleState>(() =>
    buildInitialSchedule(booking),
  );
  const [resources, setResources] = useState<EventBookingResourceInput[]>(() =>
    buildInitialResources(booking),
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!picksRequester) return;
    let cancelled = false;

    UserService.loadUsers({ account_status: "Active" })
      .then((response) => {
        const rows = response.data?.users ?? response.data?.data ?? [];
        if (!cancelled) {
          setRequesterDirectory(Array.isArray(rows) ? rows : []);
        }
      })
      .catch(() => {
        if (!cancelled) setRequesterDirectory([]);
      });

    return () => {
      cancelled = true;
    };
  }, [picksRequester]);

  useEffect(() => {
    if (booking || !user?.office_id || picksRequester) return;

    setFormData((previous) => ({
      ...previous,
      office_id: String(user.office_id),
    }));
  }, [booking, user?.office_id]);

  const [serverError, setServerError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [feeQuote, setFeeQuote] = useState<EventBookingFeeSnapshot | null>(null);
  const signsOnSubmit =
    user?.role?.slug === RoleSlug.FACULTY_STAFF ||
    user?.role?.slug === RoleSlug.STUDENT_REPUBLIC;
  const [hasSignature, setHasSignature] = useState(true);

  useEffect(() => {
    if (!signsOnSubmit) return;
    void SignatureService.show()
      .then((response) => setHasSignature(Boolean(response.data.data.has_signature)))
      .catch(() => setHasSignature(false));
  }, [signsOnSubmit]);

  // Conflict check
  const [conflicts, setConflicts] = useState<VenueConflict[]>([]);
  const [availabilityBlocked, setAvailabilityBlocked] = useState("");
  const [suggestions, setSuggestions] = useState<ConflictSuggestion[]>([]);
  const [checking, setChecking] = useState(false);
  const checkId = useRef(0);

  const [scheduleRestrictions, setScheduleRestrictions] = useState<string[]>([]);
  const [reservationSpan, setReservationSpan] = useState<
    "standard" | "whole_semester" | "whole_summer"
  >(
    booking?.reservation_span === "whole_semester" ||
      booking?.reservation_span === "whole_summer"
      ? booking.reservation_span
      : "standard",
  );
  const [responsibilitiesAcknowledged, setResponsibilitiesAcknowledged] =
    useState(Boolean(booking?.gym_responsibilities_acknowledged));
  const [universityWide, setUniversityWide] = useState(
    Boolean(booking?.university_wide_activity) && canDesignateUniversityWide,
  );
  const [scheduleNote, setScheduleNote] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [gymPolicyOpen, setGymPolicyOpen] = useState(false);
  const gymPrompted = useRef(false);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentPreviewUrl, setAttachmentPreviewUrl] = useState("");
  const [removeExistingAttachment, setRemoveExistingAttachment] =
    useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const existingAttachment = booking?.attachments?.[0] ?? null;

  const today = getToday();

  // --------------------------------------
  // OPTIONS
  // --------------------------------------

  const venueOptions = useMemo(
    () => venues.filter((venue) => !venue.is_deleted),
    [venues],
  );

  const hasSelectableVenue = useMemo(
    () =>
      venueOptions.some(
        (venue) =>
          venue.status === "available" || venue.venue_id === booking?.venue_id,
      ),
    [venueOptions, booking?.venue_id],
  );

  const selectedVenue = useMemo(
    () =>
      venueOptions.find(
        (venue) => venue.venue_id === Number(formData.venue_id),
      ) ?? null,
    [venueOptions, formData.venue_id],
  );
  const gymBooking = isFcuGym(selectedVenue?.venue);

  useEffect(() => {
    if (!gymBooking) {
      gymPrompted.current = false;
      setGymPolicyOpen(false);
      return;
    }

    if (!gymPrompted.current) {
      gymPrompted.current = true;
      setGymPolicyOpen(true);
    }
  }, [gymBooking]);

  // --------------------------------------
  // SCHEDULE (derived)
  // --------------------------------------

  const occurrences = useMemo(() => buildOccurrences(schedule), [schedule]);

  const schedulePayload = useMemo(
    () => buildSchedulePayload(schedule, occurrences),
    [schedule, occurrences],
  );

  const scheduleErrors = useMemo(() => {
    const next = validateSchedule(schedule, occurrences, today, historyBypass, bookingLimits);
    const windowError = bookingWindowError(occurrences, gymBooking);
    const gymError = gymBooking && !universityWide ? gymScheduleError(occurrences) : "";

    if (gymError) next.time_start = gymError;
    else if (windowError) next.time_start = windowError;

    const closed = maintenanceBookingError(
      selectedVenue?.maintenance,
      occurrences,
    );

    if (closed) next.venue_id = closed;

    return next;
  }, [schedule, occurrences, today, historyBypass, bookingLimits, gymBooking, universityWide, selectedVenue]);

  const scheduleReady = Object.keys(scheduleErrors).length === 0;

  const conflictDates = useMemo(
    () => new Set(conflicts.map((c) => c.date)),
    [conflicts],
  );

  // Server messages that have no field of their own in SchedulePicker
  const scheduleServerMessages = Object.entries(errors)
    .filter(
      ([key]) =>
        key.startsWith("dates") ||
        key.startsWith("overrides") ||
        key.startsWith("excluded_dates"),
    )
    .map(([, message]) => message);

  // --------------------------------------
  // CONFLICT CHECK (debounced dry run)
  // --------------------------------------

  const checkKey = JSON.stringify({
    venue: formData.venue_id,
    schedule: schedulePayload,
    ready: scheduleReady,
    universityWide,
    reservationSpan,
  });

  useEffect(() => {
    if (!formData.venue_id || !scheduleReady) {
      checkId.current += 1;
      setConflicts([]);
      setSuggestions([]);
      setAvailabilityBlocked("");
      setChecking(false);
      return;
    }

    const id = ++checkId.current;
    setChecking(true);

    const handle = window.setTimeout(async () => {
      try {
        const response = await EventBookingService.checkAvailability({
          ...schedulePayload,
          venue_id: Number(formData.venue_id),
          exclude_event_booking_id: booking?.event_booking_id,
          university_wide_activity: universityWide,
          reservation_span: reservationSpan,
        });

        if (id !== checkId.current) return;

        setConflicts(response.data.conflicts ?? []);
        setSuggestions(response.data.suggestions ?? []);
        setScheduleRestrictions(response.data.schedule_restrictions ?? []);
        setAvailabilityBlocked("");
      } catch (error) {
        if (id !== checkId.current) return;

        setConflicts([]);
        setSuggestions([]);
        setScheduleRestrictions([]);
        const parsed = parseApiError(
          error,
          "The venue calendar could not be checked. This request cannot be sent until the schedule is confirmed.",
        );
        const details = Object.values(parsed.fieldErrors).filter(Boolean);

        setAvailabilityBlocked(
          details.length > 0 ? details.join(" ") : parsed.message,
        );
      } finally {
        if (id === checkId.current) setChecking(false);
      }
    }, 400);

    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkKey, booking?.event_booking_id, universityWide, reservationSpan]);

  useEffect(() => {
    if (!formData.venue_id || !scheduleReady) {
      setFeeQuote(null);
      return;
    }

    const handle = window.setTimeout(async () => {
      try {
        const response = await EventBookingService.previewFee({
          ...schedulePayload,
          venue_id: Number(formData.venue_id),
          resources: resources
            .filter((resource) => resource.resource_id)
            .map((resource) => ({
              resource_id: Number(resource.resource_id),
              quantity: Number(resource.quantity || 1),
            })),
        });
        setFeeQuote(response.data.data);
      } catch {
        setFeeQuote(null);
      }
    }, 400);

    return () => window.clearTimeout(handle);
  }, [checkKey, resources, formData.venue_id, schedulePayload, scheduleReady]);

  // Server messages about resources ("resources.0.quantity", ...)
  const resourceServerErrors = Object.entries(errors)
    .filter(([key]) => key.startsWith("resources."))
    .map(([, message]) => message);

  // --------------------------------------
  // HANDLERS
  // --------------------------------------

  const clearError = (field: string) => {
    setErrors((prev) => {
      if (!(field in prev)) return prev;

      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const clearResourceErrors = () => {
    setErrors((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([key]) => !key.startsWith("resources")),
      ),
    );
  };

  const clearScheduleErrors = () => {
    setErrors((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([key]) => !isScheduleErrorKey(key)),
      ),
    );
  };

  const handleChange = (field: keyof FormState, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearError(field);
  };

  // Each venue has its own resources, so the selection starts over
  const handleVenueChange = (venueId: string) => {
    if (venueId === formData.venue_id) return;

    setFormData((prev) => ({ ...prev, venue_id: venueId }));
    setResources([]);
    clearError("venue_id");
    clearResourceErrors();
  };

  const handleResourcesChange = (next: EventBookingResourceInput[]) => {
    setResources(next);
    clearResourceErrors();
  };

  const handleScheduleChange = (next: ScheduleState) => {
    setSchedule(next);
    setScheduleNote("");
    clearScheduleErrors();
    clearError("venue_id");
    setServerError("");
  };

  // Replace one conflicting date with a free date.
  // A single date cannot be swapped inside a range/weekly pattern, so the
  // schedule becomes hand-picked dates, each keeping its own time.
  const handlePickAlternative = (conflictDate: string, newDate: string) => {
    const dates: string[] = [];
    const overrides: Record<string, TimeRange> = {};

    occurrences.forEach((o) => {
      const date = o.date === conflictDate ? newDate : o.date;

      if (!dates.includes(date)) dates.push(date);

      if (
        o.time_start !== schedule.time_start ||
        o.time_end !== schedule.time_end
      ) {
        overrides[date] = {
          time_start: o.time_start,
          time_end: o.time_end,
        };
      }
    });

    setSchedule({
      ...schedule,
      type: "custom",
      customDates: dates.sort(),
      weekdays: [],
      excluded: [],
      overrides,
    });

    setScheduleNote(
      schedule.type === "custom"
        ? ""
        : "Your schedule is now a list of hand-picked dates so one date could be changed.",
    );
    clearScheduleErrors();
  };

  // --------------------------------------
  // VALIDATION
  // --------------------------------------

  const applyRequester = (person: UserColumns) => {
    const requestedBy =
      person.full_name?.trim() ||
      [person.first_name, person.middle_name, person.last_name, person.suffix_name]
        .filter((part) => part && part.trim())
        .join(" ");

    setSelectedRequesterId(String(person.user_id));
    setFormData((previous) => ({
      ...previous,
      requested_by: requestedBy,
      email: person.email ?? "",
      tel_number: person.contact_number ?? "",
      office_id: person.office_id ? String(person.office_id) : "",
    }));
  };

  const requesterFromAccount = () => {
    if (booking || picksRequester) {
      return {
        requested_by: formData.requested_by.trim(),
        email: formData.email.trim(),
        tel_number: formData.tel_number.trim(),
        office_id: booking && !picksRequester
          ? chooseOffice
            ? formData.office_id
            : String(booking.office_id)
          : formData.office_id,
      };
    }

    const requestedBy =
      user?.full_name?.trim() ||
      [user?.first_name, user?.middle_name, user?.last_name, user?.suffix_name]
        .filter((part) => part && part.trim())
        .join(" ");

    return {
      requested_by: requestedBy,
      email: user?.email?.trim() ?? "",
      tel_number: (user?.contact_number ?? "").trim(),
      office_id: chooseOffice ? formData.office_id : String(user?.office_id ?? ""),
    };
  };

  const collectMistakes = (): Record<string, string> => {
    const newErrors: Record<string, string> = { ...scheduleErrors };

    if (!formData.venue_id) {
      newErrors.venue_id = "Please select a venue.";
    }

    if (!formData.purpose.trim()) {
      newErrors.purpose = "Event purpose is required.";
    }

    const attendees = Number(formData.expected_attendees);

    if (
      !formData.expected_attendees ||
      !Number.isInteger(attendees) ||
      attendees < 1
    ) {
      newErrors.expected_attendees = "Expected attendees must be at least 1.";
    } else if (selectedVenue && attendees > selectedVenue.capacity) {
      newErrors.expected_attendees = `This venue only accommodates ${selectedVenue.capacity.toLocaleString()} persons.`;
    }

    const hasResourceProblem = resources.some((resource) => {
      if (!Number.isInteger(resource.quantity) || resource.quantity < 1) {
        return true;
      }

      const venueResource = selectedVenue?.resources?.find(
        (item) => item.resource_id === resource.resource_id,
      );

      return (
        venueResource !== undefined &&
        venueResource.total_quantity !== null &&
        resource.quantity > venueResource.total_quantity
      );
    });

    if (hasResourceProblem) {
      newErrors.resources = "Please fix the highlighted resources.";
    }

    const requester = requesterFromAccount();

    if (picksRequester && !selectedRequesterId) {
      newErrors.requested_by = "Select the user this booking is for.";
    } else {
      if (!requester.requested_by) {
        newErrors.requested_by = picksRequester
          ? "The selected user has no name on their account."
          : "Your account has no name. Update My Profile before booking.";
      }

      if (!requester.office_id) {
        newErrors.office_id = picksRequester
          ? "The selected user has no office on their account."
          : "Your account has no office assigned.";
      }

      if (!requester.email) {
        newErrors.email = picksRequester
          ? "The selected user has no email address."
          : "Your account has no email address.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requester.email)) {
        newErrors.email = "The email address on this account is not valid.";
      }
    }

    if (gymBooking && !responsibilitiesAcknowledged) {
      newErrors.gym_responsibilities_acknowledged =
        "Acknowledge the Gym responsibilities before submitting.";
    }

    if (attachmentError) {
      newErrors.letter = attachmentError;
    }

    if (signsOnSubmit && !hasSignature) {
      newErrors.signature =
        "Save your e-signature in My Profile. It is attached automatically when you submit this booking.";
    }

    if (availabilityBlocked) {
      newErrors.schedule = availabilityBlocked;
    } else if (conflicts.length > 0) {
      newErrors.conflicts =
        "This venue already has a pending or approved booking at that time. Pick another date or change the time.";
    } else if (scheduleRestrictions.length > 0) {
      newErrors.schedule = scheduleRestrictions[0];
    }

    return newErrors;
  };

  // --------------------------------------
  // SUBMIT
  // --------------------------------------

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError("");
    setSubmitted(true);

    if (checking) {
      setServerError("Still checking the venue schedule. Please try again.");
      toast.error("Still checking the venue schedule. Please try again.");
      return;
    }

    const mistakes = collectMistakes();
    setErrors(mistakes);
    if (Object.keys(mistakes).length > 0) {
      revealMistakes(mistakes);
      return;
    }

    const requester = requesterFromAccount();
    const payload: EventBookingFormData = {
      ...schedulePayload,

      venue_id: Number(formData.venue_id),

      purpose: formData.purpose.trim(),
      description: formData.description.trim() || null,

      expected_attendees: Number(formData.expected_attendees),

      resources: resources
        .filter((resource) => resource.resource_id !== null)
        .map((resource) => ({
        resource_id: resource.resource_id,
        resource_name: resource.resource_name.trim(),
        quantity: resource.quantity,
        notes: null,
      })),

      requested_by: requester.requested_by,
      office_id: Number(requester.office_id),

      email: requester.email,
      tel_number: requester.tel_number,
      university_wide_activity: gymBooking && universityWide,
      reservation_span: gymBooking ? reservationSpan : "standard",
      gym_responsibilities_acknowledged:
        gymBooking && responsibilitiesAcknowledged,
    };

    try {
      await onSubmit(payload, {
        file: attachmentFile,
        removeExisting: removeExistingAttachment,
      });
    } catch (error) {
      const { status, message, fieldErrors } = parseApiError(
        error,
        "Something went wrong while saving the booking.",
      );

      if (status === 422 && Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        revealMistakes(fieldErrors);
        setServerError(fieldErrors.venue_id ?? fieldErrors.status ?? "");
      } else {
        setServerError(message);
      }
    }
  };

  const hasErrors = Object.keys(errors).length > 0;

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5">
      <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* FORM */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
            {/* HERO HEADER */}
            <div
              className="relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_6px_14px_rgba(0,0,0,0.25)]"
              style={{ backgroundImage: GRADIENT }}
            >
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="rounded-2xl bg-white/15 p-3">
                    <CalendarDays className="h-6 w-6 text-[#FFB800]" />
                  </div>

                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">
                      FilSched
                    </p>

                    <h1 className="text-2xl font-bold">{title}</h1>

                    <p className="mt-1 text-sm text-white/80">{subtitle}</p>

                    {subtitleExtra && (
                      <p className="mt-1 text-xs text-white/70">
                        {subtitleExtra}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="rounded-lg p-2 text-white transition hover:bg-white/20 disabled:opacity-50"
                  aria-label="Close form"
                >
                  <X size={22} />
                </button>
              </div>
            </div>

            {/* SIGNATURE REMINDER */}
            {signsOnSubmit && !hasSignature && (
              <div data-field="signature" className={NOTICE_BOX}>
                Save your e-signature in{" "}
                <Link to="/profile" className="font-semibold underline">
                  My Profile
                </Link>{" "}
                before booking. It is placed on the booking slip automatically.
              </div>
            )}

            {/* SERVER ERROR */}
            {serverError && (
              <div role="alert" className={`flex items-start gap-2 ${ALERT_BOX}`}>
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>{serverError}</p>
              </div>
            )}

            {/* VALIDATION SUMMARY */}
            {hasErrors && !serverError && <FormMistakeSummary errors={errors} />}

            {/* VENUE */}
            <section className={CARD} data-field="venue_id">
              <SectionTitle
                icon={<MapPin size={18} className="text-[#2E5A99]" />}
                title="Venue Information"
              />

              <label className={LABEL}>
                Select Venue <span className="text-[#B91C1C]">*</span>
              </label>

              <VenueSelect
                venues={venueOptions}
                value={formData.venue_id}
                onChange={handleVenueChange}
                allowedUnavailableId={booking?.venue_id}
                disabled={isSubmitting}
                error={scheduleErrors.venue_id || errors.venue_id}
              />

              {!hasSelectableVenue && (
                <p className="mt-2 text-xs text-[#7A5600]">
                  No available venues found.
                </p>
              )}

              {selectedVenue && <VenueDetailsCard venue={selectedVenue} />}
              {gymBooking && (
                <div className={`mt-3 space-y-3 ${NOTICE_BOX}`}>
                  <p className="font-semibold">FCU Gym policy</p>
                  <p>
                    This venue can be booked only during the posted Gym hours. Other times, including Sunday, are blocked.
                  </p>
                  <button
                    type="button"
                    onClick={() => setGymPolicyOpen(true)}
                    className="font-semibold text-[#1B3A80] underline"
                  >
                    Read the FCU Gym policy
                  </button>
                  <label className="block">
                    Reservation length
                    <select
                      value={reservationSpan}
                      onChange={(event) =>
                        setReservationSpan(
                          event.target.value as
                            | "standard"
                            | "whole_semester"
                            | "whole_summer",
                        )
                      }
                      className={`mt-1 ${INPUT}`}
                    >
                      <option value="standard">Selected dates</option>
                      <option value="whole_semester">Whole semester</option>
                      <option value="whole_summer">Whole summer</option>
                    </select>
                  </label>
                  {reservationSpan === "whole_semester" && (
                    <p>A whole-semester Gym reservation is strongly discouraged. The request can still be submitted.</p>
                  )}
                  {reservationSpan === "whole_summer" && (
                    <p>A whole-summer Gym reservation is strongly discouraged. The request can still be submitted.</p>
                  )}
                  <div>
                    <p className="font-semibold">Responsibilities</p>
                    <ul className="mt-1 list-disc pl-5">
                      {GYM_RESPONSIBILITIES.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <label data-field="gym_responsibilities_acknowledged" className="mt-2 flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={responsibilitiesAcknowledged}
                        onChange={(event) =>
                          setResponsibilitiesAcknowledged(event.target.checked)
                        }
                        className="mt-1"
                      />
                      <span>I acknowledge these responsibilities for this Gym booking.</span>
                    </label>
                    <ErrorMessage message={errors.gym_responsibilities_acknowledged} />
                  </div>
                  {canDesignateUniversityWide && (
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={universityWide}
                        onChange={(event) => setUniversityWide(event.target.checked)}
                        className="mt-1"
                      />
                      <span>This is a University-wide activity. The permitted Gym schedule does not apply.</span>
                    </label>
                  )}
                  {scheduleRestrictions.length > 0 && !universityWide && (
                    <p>{scheduleRestrictions[0]}</p>
                  )}
                </div>
              )}
              {feeQuote && (
                <div className="mt-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-4 text-sm text-[#5B6678]">
                  <p className="font-semibold text-[#112138]">Estimated charges</p>
                  <p className="mt-1 text-xs leading-5 text-[#5B6678]">
                    {RENTAL_FEE_EXPLAINER}
                  </p>
                  {(feeQuote.lines ?? []).length === 0 ? (
                    <p className="mt-2">
                      {feeQuote.calculation_note ?? "No venue rate is configured for this schedule yet."}
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1 text-[#112138]">
                      {(feeQuote.lines ?? []).map((line, index) => (
                        <li key={`${line.line_type}-${line.schedule_date ?? "booking"}-${index}`}>
                          {describeFeeLine(line)}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 flex justify-between gap-3 font-semibold text-[#112138]">
                    <span>Estimated total</span>
                    <span>
                      {feeQuote.total_amount == null
                        ? "Not yet configured"
                        : formatPeso(feeQuote.total_amount)}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#8A97B8]">
                    This is an estimate. The recorded charge does not change if the venue rate changes later.
                  </p>
                </div>
              )}
            </section>

            {/* EVENT DETAILS */}
            <section className={CARD}>
              <SectionTitle
                icon={<CalendarDays size={18} className="text-[#2E5A99]" />}
                title="Event Details"
              />

              <div className="space-y-4">
                <div data-field="purpose">
                  <label className={LABEL}>
                    Event Purpose <span className="text-[#B91C1C]">*</span>
                  </label>

                  <input
                    type="text"
                    value={formData.purpose}
                    onChange={(e) => handleChange("purpose", e.target.value)}
                    placeholder="Enter event name or purpose"
                    maxLength={200}
                    className={INPUT}
                    disabled={isSubmitting}
                  />

                  <ErrorMessage message={errors.purpose} />
                </div>

                <div>
                  <label className={LABEL}>Description</label>

                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      handleChange("description", e.target.value)
                    }
                    rows={3}
                    placeholder="Provide additional information about the event..."
                    className={INPUT}
                    disabled={isSubmitting}
                  />

                  <ErrorMessage message={errors.description} />
                </div>
              </div>
            </section>

            {/* SCHEDULE */}
            <section className={CARD} data-field="schedule">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock size={18} className="text-[#2E5A99]" />
                  <h3 className="font-semibold text-[#112138]">
                    Event Schedule
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setCalendarOpen(true)}
                  disabled={!selectedVenue}
                  title={
                    selectedVenue
                      ? "See which dates are already booked"
                      : "Select a venue first"
                  }
                  className={BTN_SECONDARY}
                >
                  <CalendarDays size={16} />
                  View venue calendar
                </button>
              </div>

              <SchedulePicker
                value={schedule}
                onChange={handleScheduleChange}
                occurrences={occurrences}
                conflictDates={conflictDates}
                errors={{ ...errors, ...scheduleErrors }}
                extraMessages={[
                  ...scheduleServerMessages,
                  ...(gymBooking ? [] : scheduleRestrictions),
                ]}
                timeHint={
                  gymBooking
                    ? "FCU Gym: Mon, Tue, Thu, Fri 6:00–8:00 AM and 4:00–6:00 PM. Wed and Sat 6:00 AM–6:00 PM. Sunday is closed."
                    : "Bookings are allowed only from 7:00 AM to 10:00 PM."
                }
                today={today}
                historyBypass={historyBypass}
                limits={bookingLimits}
                disabled={isSubmitting}
              />

              {scheduleNote && (
                <p className="mt-3 rounded-2xl bg-[#E3EBFF] px-4 py-2.5 text-xs text-[#1B3A80]">
                  {scheduleNote}
                </p>
              )}

              {/* AVAILABILITY STATUS */}
              {selectedVenue && scheduleReady && (
                <div className="mt-4 space-y-4">
                  {checking ? (
                    <p className="flex items-center gap-2 text-xs text-[#8A97B8]">
                      <Loader2 size={14} className="animate-spin" />
                      Checking venue availability...
                    </p>
                  ) : availabilityBlocked ? (
                    <div className={ALERT_BOX}>{availabilityBlocked}</div>
                  ) : conflicts.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-2xl border border-[#B7E8C6] bg-[#DCFCE7] px-4 py-3 text-sm text-[#15803D]">
                      <CheckCircle2 size={16} className="shrink-0" />
                      The venue is free on all {occurrences.length}{" "}
                      {occurrences.length === 1 ? "date" : "dates"}.
                    </div>
                  ) : (
                    <ScheduleConflictPanel
                      conflicts={conflicts}
                      suggestions={suggestions}
                      onPickAlternative={handlePickAlternative}
                      onOpenCalendar={() => setCalendarOpen(true)}
                    />
                  )}
                </div>
              )}
            </section>

            {/* PARTICIPANTS */}
            <section className={CARD}>
              <SectionTitle
                icon={<Users size={18} className="text-[#2E5A99]" />}
                title="Participants"
              />

              <div data-field="expected_attendees">
                <label className={LABEL}>
                  Expected Attendees <span className="text-[#B91C1C]">*</span>
                </label>

                <input
                  type="number"
                  min="1"
                  max={selectedVenue?.capacity}
                  step="1"
                  value={formData.expected_attendees}
                  onChange={(e) =>
                    handleChange("expected_attendees", e.target.value)
                  }
                  className={INPUT}
                  disabled={isSubmitting}
                />

                {selectedVenue && (
                  <p className="mt-1.5 text-xs text-[#8A97B8]">
                    Maximum capacity: {selectedVenue.capacity.toLocaleString()}{" "}
                    persons
                  </p>
                )}

                <ErrorMessage message={errors.expected_attendees} />
              </div>
            </section>

            {/* RESOURCES */}
            <section className={CARD} data-field="resources">
              <SectionTitle
                icon={<Package size={18} className="text-[#2E5A99]" />}
                title="Venue Resources & Equipment"
              />

              <BookingResourcePicker
                venue={selectedVenue}
                value={resources}
                onChange={handleResourcesChange}
                disabled={isSubmitting}
                showErrors={submitted}
                errorMessages={resourceServerErrors}
              />

              <ErrorMessage message={errors.resources} />
            </section>

            {picksRequester && (
              <section className={CARD} data-field="requested_by">
                <SectionTitle
                  icon={<Building2 size={18} className="text-[#2E5A99]" />}
                  title="Requester"
                />
                <label className={LABEL} htmlFor="event-requester-user">
                  User <span className="text-[#B91C1C]">*</span>
                </label>
                <select
                  id="event-requester-user"
                  value={selectedRequesterId}
                  onChange={(event) => {
                    const person = requesterDirectory.find(
                      (item) => String(item.user_id) === event.target.value,
                    );
                    if (person) applyRequester(person);
                    else setSelectedRequesterId("");
                  }}
                  className={INPUT}
                  disabled={isSubmitting}
                >
                  <option value="">Select a user</option>
                  {requesterDirectory
                    .filter((person) => !person.is_deleted)
                    .map((person) => {
                      const name =
                        person.full_name?.trim() ||
                        [person.first_name, person.last_name].filter(Boolean).join(" ");
                      const office = person.office?.office_name;
                      return (
                        <option key={person.user_id} value={person.user_id}>
                          {office ? `${name} · ${office}` : name}
                        </option>
                      );
                    })}
                </select>
                <p className="mt-1.5 text-xs text-[#8A97B8]">
                  The selected account supplies the name, email, and office. A contact number is included when the account has one.
                </p>
                {selectedRequesterId && formData.requested_by ? (
                  <dl className="mt-4 grid grid-cols-1 gap-2 rounded-2xl bg-[#F5F8FF] p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-[#5B6678]">Name</dt>
                      <dd className="font-semibold text-[#112138]">{formData.requested_by}</dd>
                    </div>
                    <div>
                      <dt className="text-[#5B6678]">Email</dt>
                      <dd className="font-semibold text-[#112138]">{formData.email || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[#5B6678]">Contact number</dt>
                      <dd className="font-semibold text-[#112138]">{formData.tel_number || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[#5B6678]">Office</dt>
                      <dd className="font-semibold text-[#112138]">
                        {requesterDirectory.find(
                          (person) => String(person.user_id) === selectedRequesterId,
                        )?.office?.office_name || "—"}
                      </dd>
                    </div>
                  </dl>
                ) : null}
                <ErrorMessage
                  message={
                    errors.requested_by ||
                    errors.email ||
                    errors.office_id
                  }
                />
              </section>
            )}

            {/* LETTER OF REQUEST */}
            <section className={CARD} data-field="letter">
              <SectionTitle
                icon={<FileText size={18} className="text-[#2E5A99]" />}
                title="Letter of Request"
              />

              <p className="mb-3 text-sm text-[#5B6678]">
                Optional. Attach a PDF, JPG, or PNG up to 5 MB. You can replace
                or remove it before submitting this request.
              </p>

              {existingAttachment && !removeExistingAttachment && !attachmentFile ? (
                <div className="mb-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-3 text-sm">
                  <p className="font-semibold text-[#112138]">
                    {existingAttachment.original_filename}
                  </p>
                  <p className="text-[#5B6678]">
                    {formatFileSize(existingAttachment.file_size)}
                  </p>
                </div>
              ) : null}

              {attachmentFile ? (
                <div className="mb-3 rounded-2xl border border-[#C9D6EE] bg-[#F5F8FF] p-3 text-sm">
                  <p className="font-semibold text-[#112138]">
                    {attachmentFile.name}
                  </p>
                  <p className="text-[#5B6678]">
                    {formatFileSize(attachmentFile.size)}
                  </p>
                  {attachmentFile.type.startsWith("image/") && attachmentPreviewUrl ? (
                    <img
                      src={attachmentPreviewUrl}
                      alt="Letter preview"
                      className="mt-3 max-h-48 rounded-xl border border-[#C9D6EE]"
                    />
                  ) : null}
                  {attachmentFile.type === "application/pdf" && attachmentPreviewUrl ? (
                    <iframe
                      title="Letter preview"
                      src={attachmentPreviewUrl}
                      className="mt-3 h-56 w-full rounded-xl border border-[#C9D6EE]"
                    />
                  ) : null}
                </div>
              ) : null}

              {uploadProgress !== null ? (
                <div className="mb-3">
                  <div className="mb-1 text-xs font-medium text-[#2E5A99]">
                    Uploading letter... {uploadProgress}%
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#E3EBFF]">
                    <div
                      className="h-full bg-[#2E5A99]"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <label className={`${BTN_SECONDARY} cursor-pointer`}>
                  <Upload size={16} />
                  {attachmentFile || existingAttachment
                    ? "Replace letter"
                    : "Upload letter"}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    className="hidden"
                    disabled={isSubmitting}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      event.target.value = "";
                      if (!file) return;
                      const allowed =
                        ACCEPTED_ATTACHMENT_TYPES.includes(file.type) ||
                        /\.(pdf|jpe?g|png)$/i.test(file.name);
                      if (!allowed) {
                        setAttachmentError("Use a PDF, JPG, or PNG file.");
                        return;
                      }
                      if (file.size > MAX_ATTACHMENT_BYTES) {
                        setAttachmentError("The letter must be 5 MB or smaller.");
                        return;
                      }
                      if (attachmentPreviewUrl) {
                        URL.revokeObjectURL(attachmentPreviewUrl);
                      }
                      setAttachmentError("");
                      setAttachmentFile(file);
                      setAttachmentPreviewUrl(URL.createObjectURL(file));
                      setRemoveExistingAttachment(false);
                    }}
                  />
                </label>
                {attachmentFile || (existingAttachment && !removeExistingAttachment) ? (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      if (attachmentPreviewUrl) {
                        URL.revokeObjectURL(attachmentPreviewUrl);
                      }
                      setAttachmentFile(null);
                      setAttachmentPreviewUrl("");
                      setRemoveExistingAttachment(Boolean(existingAttachment));
                    }}
                    className={BTN_DANGER}
                  >
                    <Trash2 size={14} />
                    Remove
                  </button>
                ) : null}
              </div>
              <ErrorMessage message={errors.letter || attachmentError} />
            </section>

            {/* NOTICE */}
            <div className={NOTICE_BOX}>
              <p className="font-semibold">{notice.title}</p>
              <p className="mt-1">{notice.text}</p>
            </div>
          </div>

          {/* FOOTER */}
          <div
            className={`flex flex-col-reverse gap-3 border-t border-[#E5E8EF] bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-6 ${
              onView ? "sm:justify-between" : "sm:justify-end"
            }`}
          >
            {onView && (
              <button
                type="button"
                onClick={onView}
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#B7E8C6] bg-[#DCFCE7] px-5 py-2.5 text-sm font-semibold text-[#15803D] transition hover:bg-[#C8F5D8] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Eye size={17} />
                View
              </button>
            )}

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className={BTN_SECONDARY}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                !hasSelectableVenue ||
                checking ||
                conflicts.length > 0 ||
                Boolean(availabilityBlocked)
              }
              className={BTN_PRIMARY}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  {submittingLabel}
                </>
              ) : (
                <>
                  <Save size={17} />
                  {submitLabel}
                </>
              )}
            </button>
            </div>
          </div>
        </form>
      </div>

      {gymPolicyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040A22]/60 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gym-policy-title"
            className="max-h-[88vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-6 text-[#112138] shadow-xl"
          >
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#FFB800]">FilSched</p>
            <h2 id="gym-policy-title" className="mt-1 text-xl font-bold">
              FCU Gym booking policy
            </h2>
            <p className="mt-2 text-sm text-[#5B6678]">
              This policy applies only to event bookings for the FCU Gym. The Gym may be used only during the hours below, except for a University-wide activity.
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <p className="font-semibold">1. Permitted hours</p>
                <p className="mt-1">Monday, Tuesday, Thursday, and Friday: 6:00 AM–8:00 AM and 4:00 PM–6:00 PM.</p>
                <p>Wednesday and Saturday: 6:00 AM–6:00 PM.</p>
                <p>Sunday is not part of the permitted Gym schedule. A booking outside these hours cannot be submitted.</p>
              </div>
              <p>
                2. Booking is first come, first served. A whole-semester or whole-summer reservation is strongly discouraged.
              </p>
              <p>
                3. The organization or department using the Gym is responsible for cleanliness and for protecting the facilities and equipment, including chairs and fans.
              </p>
              <p>
                4. Damage caused by negligence is charged by the University to the organization, department, or group holding the activity.
              </p>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                className={BTN_SECONDARY}
                onClick={() => setGymPolicyOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className={BTN_PRIMARY}
                onClick={() => {
                  setResponsibilitiesAcknowledged(true);
                  setGymPolicyOpen(false);
                }}
              >
                I understand and agree
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VENUE CALENDAR POP-UP */}
      {calendarOpen && selectedVenue && (
        <VenueCalendarModal
          venueId={selectedVenue.venue_id}
          venueName={selectedVenue.venue}
          excludeBookingId={booking?.event_booking_id}
          initialDate={conflicts[0]?.date ?? occurrences[0]?.date}
          onClose={() => setCalendarOpen(false)}
        />
      )}
    </div>
  );
};

export default EventBookingForm;