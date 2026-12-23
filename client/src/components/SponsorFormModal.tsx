import { useEffect, useState, type MouseEvent } from "react";
import PhotoPositionControls from "./executive/PhotoPositionControls";
import type { PositionValues } from "../util/photoPosition";
import type { SponsorFormValues } from "../util/sponsorForm";
export type { SponsorFormValues };
import type { Sponsor } from "../util/sponsors";
import EditChoices from "./EditChoices";
import { areaKey, useRemovedOptions } from "../util/removedOptions";
import {
  areaHeading,
  areasFor,
  SPONSOR_KINDS,
  SPONSOR_AREAS,
  SPONSOR_LOCATIONS,
  sponsorPlace,
} from "../util/sponsorGroups";

export const emptySponsorFormValues: SponsorFormValues = {
  name: "",
  description: "",
  kind: "",
  category: "cbd",
  area: "",
};

interface SponsorFormModalProps {
  isOpen: boolean;
  title: string;
  submitLabel: string;
  values: SponsorFormValues;
  onChange: (field: keyof SponsorFormValues, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  onImageChange: (file: File | null) => void;
  imageFile?: File | null;
  imageSrc?: string | null;
  position: PositionValues;
  onPositionChange: (field: keyof PositionValues, value: string) => void;
  isSubmitting?: boolean;
  // Used to offer areas that have been typed in before.
  sponsors: Sponsor[];
  error?: string;
}

const inputClassName =
  "w-full py-2 border-t-0 border-l-0 border-r-0 border-b-yellow-dark border-2 outline-none";

const renderTextField = (
  label: string,
  field: keyof SponsorFormValues,
  values: SponsorFormValues,
  onChange: (field: keyof SponsorFormValues, value: string) => void,
  fullWidth = true
) => (
  <div
    className={fullWidth ? "flex flex-col gap-1 w-full" : "flex flex-col gap-1"}
  >
    <h3 className="text-lg font-bold">{label}</h3>
    <input
      id={field}
      type="text"
      value={values[field]}
      onChange={(e) => onChange(field, e.target.value)}
      className={
        fullWidth
          ? inputClassName
          : "w-fit py-2 border-t-0 border-l-0 border-r-0 border-b-yellow-dark border-2 outline-none"
      }
    />
  </div>
);

const NEW_AREA = "__new";

// A list of the area headings, with the choice of typing a new one.
function AreaField({
  values,
  sponsors,
  onChange,
}: Readonly<{
  values: SponsorFormValues;
  sponsors: Sponsor[];
  onChange: (field: keyof SponsorFormValues, value: string) => void;
}>) {
  const [typing, setTyping] = useState(false);
  const { removed, remove, restore } = useRemovedOptions();
  const everyArea = areasFor(values.category, sponsors);
  const location = values.category;
  const isRemoved = (area: string) =>
    removed.sponsorAreas.includes(areaKey(location, area));
  // Standard areas can be taken off the list; others vanish when unused.
  const areas = everyArea.filter(
    (area) =>
      !SPONSOR_AREAS[location].includes(area) ||
      !isRemoved(area) ||
      area === values.area
  );
  const isNew =
    typing || (values.area !== "" && !everyArea.includes(values.area));
  const usedBy = (area: string) =>
    sponsors.filter((sponsor) => {
      const place = sponsorPlace(sponsor);
      return place.location === location && place.area === area;
    }).length;

  return (
    <div className="flex flex-col gap-1 w-full">
      <h3 className="text-lg font-bold">Area</h3>
      <select
        id="area"
        aria-label="Area"
        value={isNew ? NEW_AREA : values.area}
        onChange={(e) => {
          const next = e.target.value;
          setTyping(next === NEW_AREA);
          onChange("area", next === NEW_AREA ? "" : next);
        }}
        className={inputClassName}
      >
        <option value="">-- Choose an area --</option>
        {areas.map((area) => (
          <option key={area} value={area}>
            {areaHeading(values.category, area)}
          </option>
        ))}
        <option value={NEW_AREA}>Add a new area...</option>
      </select>
      <EditChoices
        choices={SPONSOR_AREAS[location]
          .filter((area) => !isRemoved(area))
          .map((area) => ({
            id: area,
            label: area,
            inUse: usedBy(area),
          }))}
        removed={SPONSOR_AREAS[location]
          .filter(isRemoved)
          .map((area) => ({ id: area, label: area }))}
        onRemove={(area) => remove("sponsorAreas", areaKey(location, area))}
        onRestore={(area) => restore("sponsorAreas", areaKey(location, area))}
      />
      {isNew && (
        <input
          type="text"
          aria-label="New area name"
          placeholder="Name of the new area"
          maxLength={60}
          value={values.area}
          onChange={(e) => {
            // Stay a text box even if what is typed matches a listed area.
            setTyping(true);
            onChange("area", e.target.value);
          }}
          className={inputClassName}
        />
      )}
    </div>
  );
}

export default function SponsorFormModal({
  isOpen,
  title,
  submitLabel,
  values,
  onChange,
  onImageChange,
  imageFile,
  imageSrc,
  position,
  onPositionChange,
  onClose,
  onSubmit,
  isSubmitting = false,
  sponsors,
  error,
}: Readonly<SponsorFormModalProps>) {
  const { removed, remove, restore } = useRemovedOptions();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleOverlayClick = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-[81px] lg:top-[112px] bg-black/70 flex items-end justify-center sm:items-center p-3 sm:p-6 z-40 overflow-hidden"
      onClick={handleOverlayClick}
    >
      <div className="font-alan-sans text-sm text-left text-blue-medium bg-white rounded-t-2xl sm:rounded-2xl relative w-full sm:w-auto sm:min-w-[48vw] max-w-2xl max-h-full flex flex-col overflow-hidden shadow-2xl">
        <div className="shrink-0 px-6 pt-6 sm:px-10 sm:pt-8">
          <h2 className="text-2xl! font-bold pb-2">{title}</h2>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 sm:px-10">
          <form className="flex flex-col gap-6 sm:gap-8">
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold">Add Image</h3>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="cursor-pointer rounded-md border-2 border-yellow-dark bg-yellow-light px-3 py-2 text-blue-medium disabled:cursor-not-allowed disabled:opacity-60 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-yellow-dark file:px-3 file:py-1 file:font-bold file:text-blue-medium disabled:file:cursor-not-allowed"
                disabled={isSubmitting}
                onChange={(event) =>
                  onImageChange(event.target.files?.[0] ?? null)
                }
              />
            </div>
            {(imageFile || imageSrc) && (
              <PhotoPositionControls
                src={imageSrc ?? null}
                imageFile={imageFile}
                frame={{ aspect: 1, fit: "contain" }}
                {...position}
                onChange={onPositionChange}
                disabled={isSubmitting}
              />
            )}
            {renderTextField("Sponsor Name", "name", values, onChange)}
            <div className="flex flex-col gap-1 w-full">
              <h3 className="text-lg font-bold">Description</h3>
              {/* A text area, so an offer and address can be separate lines */}
              <textarea
                id="description"
                rows={3}
                value={values.description}
                onChange={(e) => onChange("description", e.target.value)}
                className={inputClassName}
              />
            </div>

            <div className="flex flex-col gap-1 w-full">
              <h3 className="text-lg font-bold">Category</h3>
              <select
                id="kind"
                aria-label="Category"
                value={values.kind}
                onChange={(e) => onChange("kind", e.target.value)}
                className={inputClassName}
              >
                <option value="">-- Choose a category --</option>
                {SPONSOR_KINDS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1 w-full">
              <h3 className="text-lg font-bold">Location</h3>
              <select
                id="category"
                aria-label="Location"
                value={values.category}
                onChange={(e) => {
                  onChange("category", e.target.value);
                  onChange("area", "");
                }}
                className={inputClassName}
              >
                {SPONSOR_LOCATIONS.filter(
                  ({ value }) =>
                    !removed.sponsorLocations.includes(value) ||
                    value === values.category
                ).map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <EditChoices
                minimum={1}
                choices={SPONSOR_LOCATIONS.filter(
                  ({ value }) => !removed.sponsorLocations.includes(value)
                ).map(({ value, label }) => ({
                  id: value,
                  label,
                  inUse: sponsors.filter(
                    (sponsor) => sponsorPlace(sponsor).location === value
                  ).length,
                }))}
                removed={SPONSOR_LOCATIONS.filter(({ value }) =>
                  removed.sponsorLocations.includes(value)
                ).map(({ value, label }) => ({ id: value, label }))}
                onRemove={(id) => remove("sponsorLocations", id)}
                onRestore={(id) => restore("sponsorLocations", id)}
              />
            </div>

            <AreaField
              key={values.category}
              values={values}
              sponsors={sponsors}
              onChange={onChange}
            />
          </form>
        </div>

        {error && (
          <p
            role="alert"
            className="shrink-0 px-6 text-center text-sm! text-red-700"
          >
            {error}
          </p>
        )}

        <div className="shrink-0 flex justify-center py-4 sm:py-6">
          <button
            className="cursor-pointer px-12 w-fit! h-10 rounded-3xl font-bold text-lg text-blue-medium hover:text-yellow-light bg-yellow-dark! hover:bg-blue-medium! duration-200 shadow-[2px_4px] shadow-yellow-medium hover:shadow-gray-400"
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving..." : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
