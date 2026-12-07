import type { FC } from "react";
import { CircleCheck, Package, Plus, Trash2 } from "lucide-react";

import type {
  VenueResource,
  VenueResourceAvailability,
  VenueResourceCondition,
} from "../../../interfaces/VenueColumns";

export type VenueResourceInput = Omit<
  VenueResource,
  "resource_id" | "venue_id" | "created_at" | "updated_at"
> & {
  resource_id?: number;
};

interface VenueResourcesFormProps {
  resources: VenueResourceInput[];
  onChange: (resources: VenueResourceInput[]) => void;
}

const CARD =
  "rounded-2xl border border-[#C9D6EE] bg-white p-5 shadow-[0_4px_14px_rgba(0,37,131,0.06)]";

const LABEL = "mb-1.5 block text-sm font-medium text-[#112138]";

const INPUT =
  "w-full rounded-xl border border-[#C9D6EE] bg-white px-4 py-2.5 text-sm text-[#112138] outline-none transition placeholder:text-[#8A97B8] focus:border-[#2E5A99] focus:ring-2 focus:ring-[#2E5A99]/25 disabled:opacity-60";

const BTN_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#C9D6EE] bg-[#EDF0F5] px-5 py-2.5 text-sm font-semibold text-[#112138] transition hover:bg-[#E3EBFF] disabled:cursor-not-allowed disabled:opacity-50";

const BTN_DANGER =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#F5C2C2] bg-[#FEE2E2] px-4 py-2 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FDCFCF] disabled:opacity-50";

const VenueResourcesForm: FC<VenueResourcesFormProps> = ({
  resources,
  onChange,
}) => {
  const addResource = () => {
    onChange([
      ...resources,
      {
        resource_name: "",
        total_quantity: 0,
        availability_type: "available",
        condition: "good",
        coordination_office: "",
        notes: "",
      },
    ]);
  };

  const updateResource = (
    index: number,
    field: keyof VenueResourceInput,
    value: string | number | null,
  ) => {
    const updated = [...resources];

    updated[index] = {
      ...updated[index],
      [field]: value,
    };

    onChange(updated);
  };

  const removeResource = (index: number) => {
    onChange(resources.filter((_, i) => i !== index));
  };

  return (
    <div className={CARD}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Package size={18} className="text-[#2E5A99]" />
          <h2 className="font-semibold text-[#112138]">
            Venue Resources &amp; Inventory
          </h2>
        </div>

        <button type="button" onClick={addResource} className={BTN_SECONDARY}>
          <Plus size={16} />
          Add Resource
        </button>
      </div>

      <p className="mb-4 text-sm text-[#5B6678]">
        Record the equipment and supplies available at this venue.
      </p>

      {resources.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#C9D6EE] bg-[#F5F8FF] p-6 text-center text-sm text-[#5B6678]">
          No resources added yet.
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
                onClick={() => removeResource(index)}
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
                  type="text"
                  value={resource.resource_name}
                  onChange={(e) =>
                    updateResource(index, "resource_name", e.target.value)
                  }
                  placeholder="e.g. Chairs"
                  className={INPUT}
                  required
                />
              </div>

              <div>
                <label className={LABEL}>Total Quantity</label>
                <input
                  type="number"
                  min="0"
                  value={resource.total_quantity ?? ""}
                  onChange={(e) =>
                    updateResource(
                      index,
                      "total_quantity",
                      e.target.value === "" ? null : Number(e.target.value),
                    )
                  }
                  placeholder="Unknown quantity"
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
                      e.target.value as VenueResourceAvailability,
                    )
                  }
                  className={INPUT}
                >
                  <option value="available">Available</option>
                  <option value="consult_required">Consult Required</option>
                  <option value="borrowed">Borrowed</option>
                </select>
              </div>

              <div>
                <label className={LABEL}>Condition</label>
                <select
                  value={resource.condition}
                  onChange={(e) =>
                    updateResource(
                      index,
                      "condition",
                      e.target.value as VenueResourceCondition,
                    )
                  }
                  className={INPUT}
                >
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                  <option value="damaged">Damaged</option>
                  <option value="not_applicable">Not Applicable</option>
                </select>
              </div>

              <div>
                <label className={LABEL}>Coordination Office</label>
                <input
                  type="text"
                  value={resource.coordination_office ?? ""}
                  onChange={(e) =>
                    updateResource(index, "coordination_office", e.target.value)
                  }
                  placeholder="e.g. ICT, MMO, Library"
                  className={INPUT}
                />
              </div>

              <div>
                <label className={LABEL}>Notes</label>
                <input
                  type="text"
                  value={resource.notes ?? ""}
                  onChange={(e) =>
                    updateResource(index, "notes", e.target.value)
                  }
                  placeholder="Additional details"
                  className={INPUT}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default VenueResourcesForm;