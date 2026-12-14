import { useCallback, useEffect, useMemo, useState } from "react";
import { FiMapPin, FiPackage, FiUser, FiUsers } from "react-icons/fi";

import VenueService from "../../../services/VenueService";
import type { VenueColumns } from "../../../interfaces/VenueColumns";
import { useToastMessage } from "../../../hooks/useToastMessage";
import ToastMessage from "../../../components/ToastMessage/ToastMessage";
import PermanentDeleteModal from "../components/PermanentDeleteModal";
import TrashCard, { TrashCardGrid } from "../components/TrashCard";
import TrashSectionHeader from "../components/TrashSectionHeader";
import { TrashEmpty, TrashError, TrashLoading } from "../components/TrashStates";

const VenueTrash = () => {
  const [venues, setVenues] = useState<VenueColumns[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [venueToDelete, setVenueToDelete] = useState<VenueColumns | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { message, isVisible, showToastMessage, closeToastMessage } = useToastMessage("", false);
  const [toastIsFailed, setToastIsFailed] = useState(false);

  const notify = useCallback(
    (text: string, isFailed = false) => {
      setToastIsFailed(isFailed);
      showToastMessage(text);
    },
    [showToastMessage],
  );

  const loadTrash = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await VenueService.loadTrashVenues();
      const data = response.data?.data ?? response.data ?? [];
      setVenues(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error("Failed to load trashed venues:", err);
      setError(err.response?.data?.message ?? "Unable to load trashed venues. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const filteredVenues = useMemo(() => {
    const keyword = search.toLowerCase().trim();
    if (!keyword) return venues;
    return venues.filter(
      (venue) =>
        venue.venue.toLowerCase().includes(keyword) ||
        (venue.location ?? "").toLowerCase().includes(keyword) ||
        (venue.person_in_charge ?? "").toLowerCase().includes(keyword),
    );
  }, [venues, search]);

  const handleRestore = async (venue: VenueColumns) => {
    if (restoringId) return;

    try {
      setRestoringId(venue.venue_id);
      await VenueService.restoreVenue(venue.venue_id);
      setVenues((previous) => previous.filter((item) => item.venue_id !== venue.venue_id));
      notify(`"${venue.venue}" restored successfully!`);
    } catch (err: any) {
      notify(err.response?.data?.message ?? "Failed to restore the venue.", true);
    } finally {
      setRestoringId(null);
    }
  };

  const handleForceDelete = async () => {
    if (!venueToDelete || deleting) return;

    try {
      setDeleting(true);
      await VenueService.forceDeleteVenue(venueToDelete.venue_id);
      setVenues((previous) => previous.filter((item) => item.venue_id !== venueToDelete.venue_id));
      notify(`"${venueToDelete.venue}" permanently deleted.`);
      setVenueToDelete(null);
    } catch (err: any) {
      notify(err.response?.data?.message ?? "Failed to permanently delete the venue.", true);
    } finally {
      setDeleting(false);
    }
  };

  const formatDate = (value?: string) => {
    if (!value) return "—";
    return new Date(value).toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="space-y-5">
      <ToastMessage
        message={message}
        isVisible={isVisible}
        isFailed={toastIsFailed}
        onClose={closeToastMessage}
      />

      <TrashSectionHeader
        icon={<FiMapPin />}
        title="Trashed Venues"
        description="Restore venues or delete them permanently."
        count={filteredVenues.length}
        noun="venue"
        loading={loading}
        onRefresh={loadTrash}
        search={search}
        onSearch={setSearch}
        placeholder="Search trashed venues..."
      />

      {error && <TrashError message={error} onRetry={loadTrash} />}

      {loading ? (
        <TrashLoading label="Loading trashed venues..." />
      ) : filteredVenues.length === 0 ? (
        <TrashEmpty
          icon={<FiMapPin />}
          title={search ? "No matching venues" : "No trashed venues"}
          description={
            search ? "Try a different search keyword." : "Venues you delete will appear here."
          }
        />
      ) : (
        <TrashCardGrid>
          {filteredVenues.map((venue) => (
            <TrashCard
              key={venue.venue_id}
              title={venue.venue}
              subtitle={venue.location}
              meta={[
                { icon: <FiUsers />, text: `${venue.capacity.toLocaleString()} persons` },
                { icon: <FiUser />, text: venue.person_in_charge || "No person in charge" },
                { icon: <FiPackage />, text: `${venue.resources?.length ?? 0} resources` },
              ]}
              footnote={`Moved to trash on ${formatDate(venue.updated_at)}`}
              restoring={restoringId === venue.venue_id}
              disabled={restoringId !== null || deleting}
              onRestore={() => handleRestore(venue)}
              onDelete={() => setVenueToDelete(venue)}
            />
          ))}
        </TrashCardGrid>
      )}

      <PermanentDeleteModal
        open={venueToDelete !== null}
        itemName={venueToDelete?.venue ?? ""}
        description="This also deletes its resources and image. This action cannot be undone."
        busy={deleting}
        onCancel={() => setVenueToDelete(null)}
        onConfirm={handleForceDelete}
      />
    </div>
  );
};

export default VenueTrash;