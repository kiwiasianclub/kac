import { siteNow } from "../../util/siteClock";
import type { ProfileSection } from "../../pages/Profile.tsx";
import { CalendarDays, ChevronRight, Images } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../auth/useAuth.ts";
import { fetchCurrentMember, updateCurrentMember } from "../../api/usersApi";
import { getCurrentDigitalCardLink } from "../../api/digitalCardApi";
import { getTicketsByUserId } from "../../api/ticketsApi";
import {
  filterMemberFieldInput,
  getMemberValidationErrors,
  normalizeMemberProfile,
} from "../../util/memberValidation";
import FormDropdown, { type DropdownOption } from "../join/FormDropdown";
import FormField from "../join/FormField";
import {
  FACULTY_OPTIONS,
  GENDER_OPTIONS,
  UNIVERSITY_OPTIONS,
  YEAR_OPTIONS,
} from "../join/options";
import "../../style/join.css";

type ProfileDashboardProps = {
  activeSection: ProfileSection;
};

type CurrentMember = {
  createdAt?: string;
  email?: string;
  faculties?: string[];
  firstName?: string;
  lastName?: string;
  mobileNumber?: string;
  gender?: string;
  studentId?: string;
  university?: string;
  upi?: string;
  yearOfStudy?: number;
  cardNumber?: string;
  signUpMethod?: string;
  signedUpBy?: string;
};

type ProfileForm = {
  email: string;
  faculties: string[];
  firstName: string;
  lastName: string;
  memberSince: string;
  mobileNumber: string;
  gender: string;
  studentId: string;
  university: string;
  upi: string;
  yearOfStudy: string;
  cardNumber: string;
  signUpMethod: string;
  signedUpBy: string;
};

type ProfileTextField = Exclude<keyof ProfileForm, "faculties">;

const emptyProfileForm: ProfileForm = {
  email: "",
  faculties: [],
  firstName: "",
  lastName: "",
  memberSince: "",
  mobileNumber: "",
  gender: "",
  studentId: "",
  university: "",
  upi: "",
  yearOfStudy: "",
  cardNumber: "",
  signUpMethod: "",
  signedUpBy: "",
};

const UOA = "The University of Auckland";

const formatMemberSince = (createdAt?: string) => {
  if (!createdAt) return "";

  const date = new Date(createdAt);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-NZ", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

const createProfileForm = (currentUser: CurrentMember): ProfileForm => ({
  email: currentUser.email ?? "",
  faculties: currentUser.faculties ?? [],
  firstName: currentUser.firstName ?? "",
  lastName: currentUser.lastName ?? "",
  memberSince: formatMemberSince(currentUser.createdAt),
  mobileNumber: currentUser.mobileNumber ?? "",
  gender: currentUser.gender ?? "",
  studentId: currentUser.studentId ?? "",
  university: currentUser.university ?? "",
  upi: currentUser.upi ?? "",
  yearOfStudy: String(currentUser.yearOfStudy ?? ""),
  cardNumber: currentUser.cardNumber ?? "",
  signUpMethod: currentUser.signUpMethod ?? "",
  signedUpBy: currentUser.signedUpBy ?? "",
});

const getErrorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
};

type TicketEvent = {
  _id: string;
  title: string;
  datetime?: string;
  location?: string;
  imageUrl?: string;
};

type UserTicket = {
  _id: string;
  userID: string;
  eventID: TicketEvent | null;
  paymentID?: string;
  groupBuddy?: string;
  dietaryRequirements?: string;
  createdAt?: string;
};

const formatEventDate = (datetime?: string) => {
  if (!datetime) return "";
  const d = new Date(datetime);
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}`;
};

export default function ProfileDashboard({
  activeSection,
}: ProfileDashboardProps) {
  const { reload } = useAuth();
  const [currentUser, setCurrentUser] = useState<CurrentMember | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileForm>(emptyProfileForm);
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [tickets, setTickets] = useState<UserTicket[]>([]);
  const [isTicketsLoading, setIsTicketsLoading] = useState(false);
  const [digitalCardLink, setDigitalCardLink] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    getCurrentDigitalCardLink()
      .then((link) => {
        if (isMounted) setDigitalCardLink(link);
      })
      .catch(() => {
        if (isMounted) setDigitalCardLink(null);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    setIsTicketsLoading(true);

    getTicketsByUserId()
      .then((data: any) => {
        if (isMounted && Array.isArray(data)) {
          setTickets(data);
        }
      })
      .catch((err) => {
        console.error("Failed to load user tickets:", err);
      })
      .finally(() => {
        if (isMounted) {
          setIsTicketsLoading(false);
        }
      });

    const loadCurrentUser = async () => {
      try {
        const member = await fetchCurrentMember();

        if (isMounted) {
          setCurrentUser(member);
          setForm(createProfileForm(member));
        }
      } catch (error) {
        console.error("Failed to load current member:", error);
        setError(getErrorMessage(error));
      }
    };

    void loadCurrentUser();

    return () => {
      isMounted = false;
    };
  }, []);

  // Anything on the form that differs from what is saved.
  const savedForm = currentUser ? createProfileForm(currentUser) : null;
  const hasChanges =
    !!savedForm &&
    (Object.keys(savedForm) as (keyof ProfileForm)[]).some(
      (key) => JSON.stringify(form[key]) !== JSON.stringify(savedForm[key])
    );

  const discardChanges = () => {
    if (!currentUser) return;
    setForm(createProfileForm(currentUser));
    setError(null);
    setSuccessMessage(null);
  };

  const updateField = (field: ProfileTextField, value: string) => {
    setForm((current) => ({
      ...current,
      [field]: filterMemberFieldInput(field, value),
    }));
    setError(null);
    setSuccessMessage(null);
  };

  const setFaculties = (faculties: string[]) => {
    setForm((current) => ({ ...current, faculties }));
    setError(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentUser) {
      setError("Profile details are still loading.");
      return;
    }

    const isStudent = form.university !== "None";
    const normalizedForm = normalizeMemberProfile({
      ...form,
      faculties: isStudent ? form.faculties : [],
      studentId: form.university === UOA ? form.studentId : "",
      upi: form.university === UOA ? form.upi : "",
    });
    // A student ID or UPI skipped at sign-up can stay empty for now.
    const validationErrors = getMemberValidationErrors(normalizedForm, {
      optionalStudentIds: true,
    });

    // The same checks the join page makes.
    if (!form.gender) validationErrors.push("Select your gender.");
    if (isStudent && !form.yearOfStudy) {
      validationErrors.push("Select your year of study.");
    }
    if (form.university === UOA) {
      const hadStudentId = !!currentUser.studentId;
      const hadUpi = !!currentUser.upi;
      if (
        (hadStudentId || form.studentId) &&
        !/^[0-9]{7,9}$/.test(form.studentId)
      ) {
        validationErrors.push("Your student ID is 7 to 9 digits.");
      }
      if ((hadUpi || form.upi) && !/^[a-z]{3,4}[0-9]{3}$/i.test(form.upi)) {
        validationErrors.push("A UPI looks like abcd123.");
      }
    }

    if (validationErrors.length > 0) {
      setError(validationErrors.join(" "));
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setIsSaving(true);

    try {
      const updatedMember = await updateCurrentMember({
        faculties: normalizedForm.faculties,
        firstName: normalizedForm.firstName,
        lastName: normalizedForm.lastName,
        mobileNumber: normalizedForm.mobileNumber,
        gender: normalizedForm.gender,
        studentId: normalizedForm.studentId,
        university: normalizedForm.university,
        upi: normalizedForm.upi,
        ...(isStudent ? { yearOfStudy: Number(form.yearOfStudy) } : {}),
      });

      setCurrentUser(updatedMember);
      setForm(createProfileForm(updatedMember));
      // So the "please add your ..." banner goes once they have.
      void reload();
      setSuccessMessage("Details updated.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  };

  const textInput = (
    name: ProfileTextField,
    props: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) => (
    <input
      className="join-control"
      id={`join-${name}`}
      name={name}
      value={form[name]}
      onChange={(event) => updateField(name, event.target.value)}
      readOnly={isSaving}
      {...props}
    />
  );

  const answer = (name: ProfileTextField) =>
    textInput(name, { readOnly: true, value: form[name] || "—" });

  const dropdown = (
    name: "gender" | "university" | "yearOfStudy",
    placeholder: string,
    options: DropdownOption[]
  ) => (
    <FormDropdown
      id={`join-${name}`}
      labelledBy={`join-${name}-label`}
      value={form[name]}
      options={options}
      placeholder={placeholder}
      onChange={(value) => updateField(name, value)}
    />
  );

  return (
    <main className="min-w-0">
      {activeSection === "profile" && (
        <section
          data-c="profile-card"
          className="rounded-[1.35rem] bg-white px-5 py-8 shadow-[6px_6px_0_var(--color-yellow-medium)] sm:px-12 sm:py-10 lg:min-h-[36.5rem]"
        >
          <h2 className="mb-9 mt-0 font-sans text-2xl font-bold text-blue-medium">
            My Details
          </h2>

          <form
            id="profile-details-form"
            className={`join-form font-alan-sans text-blue-medium${hasChanges ? " pb-32" : ""}`}
            onSubmit={handleSubmit}
            noValidate
          >
            <section>
              <h3 className="join-heading">Personal Information</h3>
              <div className="join-grid">
                <FormField name="firstName" label="First Name" required={false}>
                  {textInput("firstName", { autoComplete: "given-name" })}
                </FormField>
                <FormField name="lastName" label="Last Name" required={false}>
                  {textInput("lastName", { autoComplete: "family-name" })}
                </FormField>
                <FormField
                  name="mobileNumber"
                  label="Phone Number"
                  required={false}
                >
                  {textInput("mobileNumber", {
                    type: "tel",
                    inputMode: "numeric",
                    autoComplete: "tel",
                  })}
                </FormField>
                <FormField name="email" label="Email" required={false}>
                  {textInput("email", { readOnly: true })}
                </FormField>
                <FormField name="gender" label="Gender" required={false}>
                  {dropdown("gender", "Select your gender", GENDER_OPTIONS)}
                </FormField>
              </div>
            </section>

            <section>
              <h3 className="join-heading">University Information</h3>
              <div className="join-grid">
                <FormField
                  name="university"
                  label="University"
                  required={false}
                  full
                >
                  {dropdown(
                    "university",
                    "Select your university",
                    UNIVERSITY_OPTIONS
                  )}
                </FormField>
                {form.university === UOA && (
                  <>
                    <FormField
                      name="studentId"
                      label="Student ID Number"
                      required={false}
                    >
                      {textInput("studentId", { inputMode: "numeric" })}
                    </FormField>
                    <FormField name="upi" label="UPI" required={false}>
                      {textInput("upi", { autoCapitalize: "none" })}
                    </FormField>
                  </>
                )}
                {form.university !== "None" && (
                  <>
                    <FormField name="faculty" label="Faculty" required={false}>
                      <FormDropdown
                        id="join-faculty"
                        labelledBy="join-faculty-label"
                        values={form.faculties}
                        options={FACULTY_OPTIONS}
                        placeholder="Select all that apply"
                        onChangeValues={setFaculties}
                      />
                    </FormField>
                    <FormField
                      name="yearOfStudy"
                      label="Year of Study"
                      required={false}
                    >
                      {dropdown(
                        "yearOfStudy",
                        "Select your year",
                        YEAR_OPTIONS
                      )}
                    </FormField>
                  </>
                )}
              </div>
            </section>

            <section>
              <h3 className="join-heading">Membership</h3>
              <div className="join-grid">
                <FormField
                  name="signUpMethod"
                  label="How did you sign up?"
                  required={false}
                >
                  {answer("signUpMethod")}
                </FormField>
                <FormField
                  name="signedUpBy"
                  label="Signed up by exec"
                  required={false}
                >
                  {answer("signedUpBy")}
                </FormField>
                {form.cardNumber && (
                  <FormField
                    name="cardNumber"
                    label="Physical KAC card number"
                    required={false}
                  >
                    {answer("cardNumber")}
                  </FormField>
                )}
                <FormField
                  name="memberSince"
                  label="Member Since"
                  required={false}
                >
                  {textInput("memberSince", { readOnly: true })}
                </FormField>
                {digitalCardLink ? (
                  <div className="join-field">
                    <span className="join-label">Digital Membership Card</span>
                    <a
                      className="button w-fit!"
                      href={digitalCardLink}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      Add to Wallet
                    </a>
                  </div>
                ) : null}
              </div>
            </section>

            {error ? (
              <p className="!m-0 !text-sm font-semibold text-red-700">
                {error}
              </p>
            ) : null}

            {successMessage ? (
              <p className="!m-0 !text-sm font-semibold text-blue-medium">
                {successMessage}
              </p>
            ) : null}
          </form>

          {createPortal(
            <AnimatePresence>
              {hasChanges && (
                <motion.div
                  key="profile-save-bar"
                  role="alertdialog"
                  aria-label="Unsaved changes"
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", stiffness: 380, damping: 36 }}
                  className="fixed inset-x-0 bottom-0 z-[60] flex justify-center sm:px-6 sm:pb-6"
                >
                  <div className="flex w-full max-w-xl flex-col gap-3 rounded-t-3xl bg-blue-medium px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 text-yellow-light shadow-[0_-6px_24px_rgba(11,45,74,0.25)] sm:flex-row sm:items-center sm:justify-between sm:rounded-3xl sm:py-4">
                    <div className="min-w-0">
                      <p className="m-0 font-bold">
                        Changes have been made. Save changes?
                      </p>
                      {error ? (
                        <p className="m-0 mt-1 text-sm font-semibold text-red-300">
                          {error}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-4 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={discardChanges}
                        disabled={isSaving}
                        className="w-auto! cursor-pointer bg-transparent! text-yellow-light! underline-offset-4 hover:underline disabled:opacity-60"
                      >
                        Discard
                      </button>
                      <button
                        type="submit"
                        form="profile-details-form"
                        disabled={isSaving || !currentUser}
                        className="w-auto! cursor-pointer rounded-full bg-yellow-dark! px-5 py-2 font-bold text-blue-medium! disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isSaving ? "Saving..." : "Save changes"}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>,
            document.body
          )}
        </section>
      )}

      {activeSection === "attended" &&
        (() => {
          const now = siteNow();
          const validTickets = tickets.filter(
            (t) => t.eventID && typeof t.eventID === "object"
          );
          const upcomingTickets = validTickets.filter((t) => {
            if (!t.eventID?.datetime) return true;
            const d = new Date(t.eventID.datetime);
            return Number.isNaN(d.getTime()) || d > now;
          });
          const pastTickets = validTickets.filter((t) => {
            if (!t.eventID?.datetime) return false;
            const d = new Date(t.eventID.datetime);
            return !Number.isNaN(d.getTime()) && d <= now;
          });
          const pastByYear = pastTickets.reduce(
            (acc: Record<string, UserTicket[]>, t) => {
              const d = new Date(t.eventID!.datetime!);
              const year = String(d.getFullYear());
              if (!acc[year]) acc[year] = [];
              acc[year].push(t);
              return acc;
            },
            {}
          );
          const sortedYears = Object.keys(pastByYear).sort((a, b) =>
            b.localeCompare(a)
          );

          return (
            <section
              data-c="profile-card"
              className="rounded-[1.35rem] bg-white px-8 py-10 shadow-[6px_6px_0_var(--color-yellow-medium)] sm:px-12 lg:min-h-[31rem]"
            >
              <h2 className="mb-9 mt-0 font-sans text-2xl font-bold text-blue-medium">
                Events I have attended
              </h2>

              <div className="font-alan-sans text-blue-medium">
                <h3 className="mb-4 mt-0 text-base font-bold">Upcoming:</h3>

                {isTicketsLoading ? (
                  <p className="text-sm font-semibold text-grey-medium italic">
                    Loading events...
                  </p>
                ) : upcomingTickets.length === 0 ? (
                  <p className="text-sm font-semibold text-grey-medium italic">
                    No upcoming events signed up for yet.
                  </p>
                ) : (
                  <div className="grid gap-4">
                    {upcomingTickets.map((ticket) => {
                      const event = ticket.eventID!;
                      return (
                        <div
                          className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center"
                          key={ticket._id}
                        >
                          <EventLabel
                            date={formatEventDate(event.datetime)}
                            icon={CalendarDays}
                            name={event.title}
                          />
                          <a
                            className="flex items-center text-base font-semibold text-yellow-dark hover:underline"
                            href={`/events/${event._id}`}
                          >
                            view details
                            <ChevronRight
                              aria-hidden="true"
                              className="ml-1 h-4 w-4"
                            />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}

                {sortedYears.map((year) => (
                  <div key={year}>
                    <h3 className="mb-4 mt-10 text-xl font-bold">{year}:</h3>
                    <div className="grid gap-4">
                      {pastByYear[year].map((ticket) => {
                        const event = ticket.eventID!;
                        return (
                          <div
                            className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center"
                            key={ticket._id}
                          >
                            <EventLabel
                              date={formatEventDate(event.datetime)}
                              icon={Images}
                              name={event.title}
                            />
                            <a
                              className="flex items-center text-base font-semibold text-yellow-dark hover:underline"
                              href={`/events/${event._id}`}
                            >
                              view photos
                              <ChevronRight
                                aria-hidden="true"
                                className="ml-1 h-4 w-4"
                              />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {!isTicketsLoading &&
                  upcomingTickets.length === 0 &&
                  pastTickets.length === 0 && (
                    <div className="mt-8">
                      <a
                        className="button inline-block text-center"
                        href="/events"
                      >
                        Explore Events &gt;
                      </a>
                    </div>
                  )}
              </div>
            </section>
          );
        })()}
    </main>
  );
}

type EventLabelProps = {
  date?: string;
  icon: typeof CalendarDays;
  name: string;
};

function EventLabel({ icon: Icon, name, date }: EventLabelProps) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Icon
        aria-hidden="true"
        className="h-4 w-4 shrink-0 text-yellow-dark"
        strokeWidth={2.2}
      />
      <span className="truncate text-base font-semibold text-blue-medium">
        {name}
      </span>
      {date ? (
        <span className="shrink-0 text-[0.7rem] font-semibold text-grey-medium">
          ({date})
        </span>
      ) : null}
    </div>
  );
}
