import { useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { deleteMember, updateMember } from "../../api/usersApi";
import { FACULTIES } from "../../constants/faculties";
import { GENDERS, UNIVERSITIES, YEARS_OF_STUDY } from "../../constants/signup";
import {
  filterMemberFieldInput,
  getMemberInputProps,
  getMemberValidationErrors,
} from "../../util/memberValidation";
import type { Member } from "./MemberColumns";

type MemberDetailsModalProps = {
  adminCount: number;
  isCurrentUser: boolean;
  member: Member;
  onClose: () => void;
  onDelete: (id: string) => void;
  onSave: (member: Member) => void;
};

const inputClass =
  "h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-blue-medium focus:ring-2 focus:ring-yellow-dark/40";

const labelClass = "text-sm font-semibold text-slate-700";

const getErrorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
};

type FormState = {
  cardNumber: string;
  email: string;
  faculties: string[];
  firstName: string;
  gender: string;
  isAdmin: boolean;
  lastName: string;
  latestMembershipYear: string;
  mobileNumber: string;
  studentId: string;
  university: string;
  upi: string;
  yearOfStudy: string;
};

const buildForm = (member: Member): FormState => ({
  cardNumber: member.cardNumber ?? "",
  email: member.email,
  faculties: member.faculties ?? [],
  firstName: member.firstName,
  gender: member.gender || member.pronouns || "",
  isAdmin: member.isAdmin,
  lastName: member.lastName,
  latestMembershipYear:
    member.latestMembershipYear === null ||
    member.latestMembershipYear === undefined
      ? ""
      : String(member.latestMembershipYear),
  mobileNumber: member.mobileNumber,
  studentId: member.studentId ?? "",
  university: member.university ?? "",
  upi: member.upi ?? "",
  yearOfStudy: member.yearOfStudy ? String(member.yearOfStudy) : "",
});

const sameList = (a: string[], b: string[]) =>
  [...a].sort().join("|") === [...b].sort().join("|");

type SelectFieldProps = {
  className?: string;
  label: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  value: string;
};

// A dropdown that also lists the member's saved answer when the list has
// since changed (older sign-up forms), so it is never silently lost.
function SelectField({
  className = "",
  label,
  onChange,
  options,
  value,
}: SelectFieldProps) {
  const known = !value || options.some((option) => option.value === value);

  return (
    <label className={`grid gap-1 ${className}`}>
      <span className={labelClass}>{label}</span>
      <select
        className={inputClass}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">—</option>
        {known ? null : <option value={value}>{value}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function MemberDetailsModal({
  adminCount,
  isCurrentUser,
  member,
  onClose,
  onDelete,
  onSave,
}: MemberDetailsModalProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [initial] = useState(() => buildForm(member));
  const [form, setForm] = useState(initial);
  const isOnlyAdmin = member.isAdmin && adminCount <= 1;
  const adminChangeBlockedReason = isCurrentUser
    ? "You cannot remove admin access from your own account."
    : isOnlyAdmin
      ? "At least one admin account must remain."
      : null;
  const deleteBlockedReason = isCurrentUser
    ? "You cannot delete your own admin account."
    : isOnlyAdmin
      ? "At least one admin account must remain."
      : null;

  const updateField = (field: keyof FormState, value: string | boolean) => {
    const nextValue =
      typeof value === "string" ? filterMemberFieldInput(field, value) : value;

    setForm((current) => ({
      ...current,
      [field]: nextValue,
    }));
  };

  const toggleFaculty = (faculty: string) => {
    setForm((current) => ({
      ...current,
      faculties: current.faculties.includes(faculty)
        ? current.faculties.filter((item) => item !== faculty)
        : [...current.faculties, faculty],
    }));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!form.isAdmin && adminChangeBlockedReason) {
      setError(adminChangeBlockedReason);
      return;
    }

    const errors = getMemberValidationErrors(form, {
      allowEmail: true,
      allowLatestMembershipYear: true,
      optionalStudentIds: true,
    }).filter((message) => message !== "Select at least one faculty.");

    if (errors.length > 0) {
      setError(errors.join(" "));
      return;
    }

    // Only what changed is sent, so an old answer that no longer matches the
    // lists is left alone unless the admin edits it.
    const changes: Record<string, unknown> = {};
    (Object.keys(form) as (keyof FormState)[]).forEach((field) => {
      if (field === "faculties" || form[field] === initial[field]) return;
      changes[field] =
        typeof form[field] === "string"
          ? (form[field] as string).trim()
          : form[field];
    });

    const universityChanged = form.university !== initial.university;
    if (universityChanged || !sameList(form.faculties, initial.faculties)) {
      changes.university = form.university.trim();
      changes.faculties = form.university === "None" ? [] : form.faculties;
    }

    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }

    setIsSaving(true);

    try {
      const updatedMember = await updateMember(member._id, changes);

      onSave(updatedMember);
      onClose();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleteBlockedReason) {
      setError(deleteBlockedReason);
      return;
    }

    if (deleteConfirmation !== "delete") return;

    setError(null);
    setIsDeleting(true);

    try {
      await deleteMember(member._id);
      onDelete(member._id);
      onClose();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleManualSave = () => {
    formRef.current?.requestSubmit();
  };

  const closeDeleteConfirm = () => {
    setDeleteConfirmation("");
    setShowDeleteConfirm(false);
  };
  const isDeleteDisabled =
    Boolean(deleteBlockedReason) ||
    (showDeleteConfirm && (deleteConfirmation !== "delete" || isDeleting));

  return (
    <div className="fixed inset-0 z-50 flex justify-center overflow-hidden bg-slate-950/60 px-4 py-6">
      <section
        aria-label={`Edit member ${member.firstName} ${member.lastName}`}
        aria-modal="true"
        className="relative flex h-[calc(100dvh-3rem)] w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl"
        role="dialog"
      >
        <button
          aria-label="Close member details"
          className="admin-modal-close-button"
          onClick={onClose}
          title="Close"
          type="button"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>

        <form
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          id="member-details-form"
          onSubmit={handleSave}
          ref={formRef}
        >
          <div className="grid gap-5 px-6 py-6">
            {error ? (
              <p className="!m-0 rounded-md border border-red-100 bg-red-50 px-3 py-2 !text-sm font-semibold text-red-700">
                {error}
              </p>
            ) : null}

            <section className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  Contact details
                </h3>
                <p className="!m-0 mt-1 !text-sm text-slate-500">
                  Core identity and contact information.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-1">
                  <span className={labelClass}>First name</span>
                  <input
                    {...getMemberInputProps("firstName")}
                    className={inputClass}
                    onChange={(event) =>
                      updateField("firstName", event.target.value)
                    }
                    required
                    value={form.firstName}
                  />
                </label>

                <label className="grid gap-1">
                  <span className={labelClass}>Last name</span>
                  <input
                    {...getMemberInputProps("lastName")}
                    className={inputClass}
                    onChange={(event) =>
                      updateField("lastName", event.target.value)
                    }
                    required
                    value={form.lastName}
                  />
                </label>

                <label className="grid gap-1">
                  <span className={labelClass}>Email</span>
                  <input
                    {...getMemberInputProps("email")}
                    className={inputClass}
                    onChange={(event) =>
                      updateField("email", event.target.value)
                    }
                    required
                    type="email"
                    value={form.email}
                  />
                </label>

                <label className="grid gap-1">
                  <span className={labelClass}>Mobile number</span>
                  <input
                    {...getMemberInputProps("mobileNumber")}
                    className={inputClass}
                    onChange={(event) =>
                      updateField("mobileNumber", event.target.value)
                    }
                    required
                    value={form.mobileNumber}
                  />
                </label>

                <SelectField
                  className="md:col-span-2"
                  label="Gender"
                  onChange={(value) => updateField("gender", value)}
                  options={GENDERS.map((gender) => ({
                    label: gender,
                    value: gender,
                  }))}
                  value={form.gender}
                />
              </div>
            </section>

            <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  Academic details
                </h3>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <SelectField
                  label="University"
                  onChange={(value) => updateField("university", value)}
                  options={UNIVERSITIES.map((university) => ({
                    label: university,
                    value: university,
                  }))}
                  value={form.university}
                />

                <SelectField
                  label="Year of study"
                  onChange={(value) => updateField("yearOfStudy", value)}
                  options={YEARS_OF_STUDY}
                  value={form.yearOfStudy}
                />

                <label className="grid gap-1">
                  <span className={labelClass}>UPI</span>
                  <input
                    {...getMemberInputProps("upi")}
                    className={inputClass}
                    onChange={(event) => updateField("upi", event.target.value)}
                    value={form.upi}
                  />
                </label>

                <label className="grid gap-1">
                  <span className={labelClass}>Student ID</span>
                  <input
                    {...getMemberInputProps("studentId")}
                    className={inputClass}
                    onChange={(event) =>
                      updateField("studentId", event.target.value)
                    }
                    value={form.studentId}
                  />
                </label>

                <label className="grid gap-1 md:col-span-2">
                  <span className={labelClass}>Membership year</span>
                  <input
                    {...getMemberInputProps("latestMembershipYear")}
                    className={inputClass}
                    onChange={(event) =>
                      updateField("latestMembershipYear", event.target.value)
                    }
                    placeholder="No year"
                    value={form.latestMembershipYear}
                  />
                </label>
              </div>

              <div className="grid gap-2">
                <span className={labelClass}>Faculties</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {FACULTIES.map((faculty) => (
                    <label
                      className="flex items-center gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 transition hover:border-slate-300"
                      key={faculty}
                    >
                      <input
                        checked={form.faculties.includes(faculty)}
                        className="h-4 w-4 accent-blue-medium"
                        onChange={() => toggleFaculty(faculty)}
                        type="checkbox"
                      />
                      {faculty}
                    </label>
                  ))}
                </div>
              </div>
            </section>

            <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-base font-bold text-slate-950">
                Sign-up answers
              </h3>
              <div className="grid gap-4 md:grid-cols-3">
                {/* How and by whom someone signed up is a record, not editable. */}
                {[
                  ["Signed up by", member.signedUpBy],
                  ["How they signed up", member.signUpMethod],
                ].map(([label, value]) => (
                  <label className="grid gap-1" key={label}>
                    <span className={labelClass}>{label}</span>
                    <input
                      className={inputClass}
                      disabled
                      value={value || "—"}
                    />
                  </label>
                ))}

                <label className="grid gap-1">
                  <span className={labelClass}>KAC card number</span>
                  <input
                    {...getMemberInputProps("cardNumber")}
                    className={inputClass}
                    onChange={(event) =>
                      updateField("cardNumber", event.target.value)
                    }
                    value={form.cardNumber}
                  />
                </label>

                {/* Only members from the old form have this answer. */}
                {member.physicalCard ? (
                  <label className="grid gap-1">
                    <span className={labelClass}>
                      Has physical card (old form)
                    </span>
                    <input
                      className={inputClass}
                      disabled
                      value={member.physicalCard}
                    />
                  </label>
                ) : null}
              </div>
            </section>

            <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-base font-bold text-slate-950">Access</h3>
              <label
                className={`flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2 text-sm font-semibold ${
                  adminChangeBlockedReason
                    ? "cursor-not-allowed bg-slate-50 text-slate-500"
                    : "cursor-pointer text-slate-700"
                }`}
              >
                <input
                  checked={form.isAdmin}
                  className="h-4 w-4 accent-blue-medium disabled:cursor-not-allowed"
                  disabled={Boolean(adminChangeBlockedReason)}
                  onChange={(event) =>
                    updateField("isAdmin", event.target.checked)
                  }
                  type="checkbox"
                />
                Admin user
              </label>
              {adminChangeBlockedReason ? (
                <p className="!m-0 !text-sm text-slate-500">
                  {adminChangeBlockedReason}
                </p>
              ) : null}
            </section>
          </div>
        </form>

        {showDeleteConfirm ? (
          <div className="admin-delete-confirm-shell">
            <div className="admin-delete-confirm">
              <div className="min-w-0">
                <p className="!m-0 !text-sm font-semibold text-red-800">
                  Delete this member?
                </p>
                <p className="!m-0 mt-1 !text-sm leading-6 text-red-700">
                  This cannot be undone. Type <strong>delete</strong> to enable
                  the delete button.
                </p>
              </div>
              <label className="grid min-w-0 gap-1">
                <span className="sr-only">Type delete to confirm</span>
                <input
                  className={`${inputClass} w-full border-red-200 focus:border-red-500 focus:ring-red-200`}
                  onChange={(event) =>
                    setDeleteConfirmation(event.target.value)
                  }
                  placeholder="Type delete"
                  value={deleteConfirmation}
                />
              </label>
              <button
                aria-label="Close delete confirmation"
                className="admin-delete-confirm-close"
                onClick={closeDeleteConfirm}
                title="Close delete confirmation"
                type="button"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        <div className="grid shrink-0 grid-cols-1 gap-3 border-t border-slate-200 bg-white px-6 py-4 sm:grid-cols-2 sm:items-start">
          <button
            className="admin-modal-save-button w-full"
            disabled={isSaving}
            onClick={handleManualSave}
            type="button"
          >
            {isSaving ? "Saving..." : "Save changes"}
          </button>
          <div className="grid gap-1">
            <button
              className="admin-modal-delete-button w-full"
              disabled={isDeleteDisabled}
              onClick={() => {
                if (deleteBlockedReason) {
                  setError(deleteBlockedReason);
                  return;
                }

                if (!showDeleteConfirm) {
                  setShowDeleteConfirm(true);
                  return;
                }

                void handleDelete();
              }}
              title={deleteBlockedReason ?? undefined}
              type="button"
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              {isDeleting ? "Deleting..." : "Delete member"}
            </button>
            {deleteBlockedReason ? (
              <p className="!m-0 max-w-xs !text-xs text-slate-500">
                {deleteBlockedReason}
              </p>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
