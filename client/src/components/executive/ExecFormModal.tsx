import { useState, type MouseEvent } from "react";
import PhotoPositionControls from "./PhotoPositionControls";
import EditChoices from "../EditChoices";
import { useRemovedOptions } from "../../util/removedOptions";

export interface ExecFormValues {
  displayName: string;
  execRole: string;
  roleGroup: string;
  ethnicity: string;
  degree: string;
  mbti: string;
  fact: string;
  sponsor: string;
  greenFlag: string;
  redFlag: string;
  emojis: string;
  imageX: string;
  imageY: string;
  imageZoom: string;
}

export const emptyExecFormValues: ExecFormValues = {
  displayName: "",
  execRole: "",
  roleGroup: "",
  ethnicity: "",
  degree: "",
  mbti: "",
  fact: "",
  sponsor: "",
  greenFlag: "",
  redFlag: "",
  emojis: "",
  imageX: "50",
  imageY: "50",
  imageZoom: "1",
};

const BUILT_IN_GROUPS = [
  { id: "president", label: "President" },
  { id: "admin", label: "Admin" },
  { id: "events", label: "Events" },
  { id: "public-relations", label: "Public Relations" },
  { id: "marketing", label: "Marketing" },
  { id: "aesir-representative", label: "Aesir Representative" },
];

const NEW_GROUP = "__new__";

// "social-media" -> "Social Media"
const groupLabel = (id: string) =>
  id.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

interface ExecFormModalProps {
  // Groups added by admins that are already in use, so they can be reused.
  customGroups?: string[];
  // Executives in each group, by group id.
  groupCounts?: Record<string, number>;
  isOpen: boolean;
  title: string;
  submitLabel: string;
  values: ExecFormValues;
  onChange: (field: keyof ExecFormValues, value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  onImageChange: (file: File | null) => void;
  imageFile?: File | null;
  imageTag?: string;
  isSubmitting?: boolean;
}

const inputClassName =
  "w-full py-2 border-t-0 border-l-0 border-r-0 border-b-yellow-dark border-2 outline-none";

const renderTextField = (
  label: string,
  field: keyof ExecFormValues,
  values: ExecFormValues,
  onChange: (field: keyof ExecFormValues, value: string) => void,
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

export default function ExecFormModal({
  customGroups = [],
  groupCounts = {},
  isOpen,
  title,
  submitLabel,
  values,
  onChange,
  onImageChange,
  imageFile,
  imageTag,
  onClose,
  onSubmit,
  isSubmitting = false,
}: Readonly<ExecFormModalProps>) {
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [wasOpen, setWasOpen] = useState(isOpen);
  const { removed, remove, restore } = useRemovedOptions();

  // Start from the plain dropdown each time the form is opened.
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (!isOpen) setCreatingGroup(false);
  }

  if (!isOpen) return null;

  // The group this executive has now, if it is not one of the choices.
  const current = values.roleGroup.trim();
  const knownIds = new Set([
    ...BUILT_IN_GROUPS.map((group) => group.id),
    ...customGroups,
  ]);
  const extraCurrent =
    current && !creatingGroup && !knownIds.has(current) ? [current] : [];
  // Standard groups taken off the list stay while this executive is in one.
  const shownBuiltIn = BUILT_IN_GROUPS.filter(
    (group) => !removed.roleGroups.includes(group.id) || group.id === current
  );

  const handleOverlayClick = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 flex items-end justify-center sm:items-center z-1000"
      onClick={handleOverlayClick}
    >
      <div className="font-alan-sans text-sm bg-white rounded-t-2xl sm:rounded-2xl pr-6 pt-8 justify-center relative border-box min-w-screen sm:min-w-[48vw] h-fit max-h-[70vh] lg:max-h-[90vh] flex flex-col gap-6">
        <div className="overflow-y-auto pl-12 pr-6">
          <h2 className="text-2xl! font-bold pb-6">{title}</h2>
          <form className="flex flex-col gap-8">
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold">Add Image</h3>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="cursor-pointer rounded-lg border-2 border-yellow-dark bg-yellow-light px-3 py-2 text-blue-medium transition-colors hover:border-blue-medium hover:bg-blue-medium hover:text-yellow-light disabled:cursor-not-allowed disabled:opacity-60 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-yellow-dark file:px-3 file:py-1 file:font-bold file:text-blue-medium file:transition-colors hover:file:bg-yellow-light disabled:file:cursor-not-allowed"
                disabled={isSubmitting}
                onChange={(event) => {
                  onImageChange(event.target.files?.[0] ?? null);
                  // A different photo starts centred again.
                  onChange("imageX", "50");
                  onChange("imageY", "50");
                  onChange("imageZoom", "1");
                }}
              />
            </div>
            <PhotoPositionControls
              imageTag={imageTag}
              imageFile={imageFile}
              imageX={values.imageX}
              imageY={values.imageY}
              imageZoom={values.imageZoom}
              onChange={onChange}
              disabled={isSubmitting}
            />
            <div className="flex flex-col lg:flex-row gap-10">
              {renderTextField("Display Name", "displayName", values, onChange)}
              {renderTextField("Executive Role", "execRole", values, onChange)}
            </div>

            <div className="flex flex-col lg:flex-row gap-10">
              <div className="flex flex-col gap-1 w-full">
                <h3 className="text-lg font-bold">Role Group</h3>
                <select
                  id="roleGroup"
                  value={creatingGroup ? NEW_GROUP : values.roleGroup}
                  onChange={(e) => {
                    if (e.target.value === NEW_GROUP) {
                      setCreatingGroup(true);
                      onChange("roleGroup", "");
                    } else {
                      setCreatingGroup(false);
                      onChange("roleGroup", e.target.value);
                    }
                  }}
                  className={inputClassName}
                >
                  <option value="" className="text-gray-500">
                    -- Please choose a group --
                  </option>
                  {shownBuiltIn.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.label}
                    </option>
                  ))}
                  {[...customGroups, ...extraCurrent].map((id) => (
                    <option key={id} value={id}>
                      {groupLabel(id)}
                    </option>
                  ))}
                  <option value={NEW_GROUP}>+ Add a new group…</option>
                </select>
                <EditChoices
                  choices={BUILT_IN_GROUPS.filter(
                    (group) => !removed.roleGroups.includes(group.id)
                  ).map((group) => ({
                    id: group.id,
                    label: group.label,
                    inUse: groupCounts[group.id] ?? 0,
                  }))}
                  removed={BUILT_IN_GROUPS.filter((group) =>
                    removed.roleGroups.includes(group.id)
                  )}
                  onRemove={(id) => remove("roleGroups", id)}
                  onRestore={(id) => restore("roleGroups", id)}
                />
                {creatingGroup && (
                  <>
                    <input
                      id="newRoleGroup"
                      type="text"
                      value={values.roleGroup}
                      maxLength={40}
                      placeholder="New group name, e.g. Treasurer"
                      onChange={(e) => onChange("roleGroup", e.target.value)}
                      className={inputClassName}
                    />
                  </>
                )}
              </div>

              {renderTextField("Ethnicity", "ethnicity", values, onChange)}
            </div>

            {renderTextField("Degree", "degree", values, onChange)}

            <div className="flex flex-col lg:flex-row gap-10">
              {renderTextField("Fun Fact", "fact", values, onChange)}
              {renderTextField("MBTI", "mbti", values, onChange)}
            </div>

            {renderTextField(
              "Favourite KAC Sponsor",
              "sponsor",
              values,
              onChange
            )}

            <div className="flex flex-col lg:flex-row gap-10">
              {renderTextField("Red Flag", "redFlag", values, onChange)}
              {renderTextField("Green Flag", "greenFlag", values, onChange)}
            </div>

            {renderTextField(
              "Favourite Emojis",
              "emojis",
              values,
              onChange,
              false
            )}
          </form>
        </div>

        <div className="flex justify-center pb-8">
          <button
            className="shadow-reveal-button cursor-pointer px-12 w-fit! h-10 rounded-3xl font-bold text-lg text-blue-medium pointer-fine:hover:text-yellow-light active:text-yellow-light bg-yellow-dark! duration-200 shadow-[2px_4px] shadow-yellow-medium pointer-fine:hover:shadow-gray-400"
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
